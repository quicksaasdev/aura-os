import { prisma } from "@/lib/db";
import { SourcingAgent, SourcingProposal } from "@/agents/SourcingAgent";
import { DirectorAgent, DirectorProposal } from "@/agents/DirectorAgent";
import { FinancialAgent } from "@/agents/FinancialAgent";
import { Product, AgentAuditLog } from "@prisma/client";

export interface ReasoningPath extends SourcingProposal {
    salesVelocity: number;
}

export async function checkInventoryLevels(merchantId: string) {
    const sourcingAgent = new SourcingAgent();
    const financialAgent = new FinancialAgent();
    // Use dependency injection or singleton in real app, instantiating here for simplicity
    const director = new DirectorAgent();

    // 1. Identify Items (ALL products for THIS merchant)
    const allProducts = await prisma.product.findMany({
        where: { merchant_id: merchantId },
        include: {
            supplier: true,
        },
    });

    const directorProposals: DirectorProposal[] = [];
    const recentLogs: any[] = []; // Keeping return type signature for UI compatibility if used

    // 2. Analyze each item
    for (const product of allProducts) {
        try {
            // PRIORITY 1: Real Data (from Vessel Ingestor / Shopify Orders)
            // PRIORITY 2: Heuristic Fallback for New Products (Fix 5: Zero Velocity Trap)
            let salesVelocity = product.sales_velocity || 0;

            // Fix 5: If velocity is 0, we assume it's a new product or slow mover.
            // We must assign a minimal velocity to prevent "Infinity" coverage masking the need to stock.
            // If ROP is 0, we default to 5 to trigger an initial order.
            if (salesVelocity <= 0) {
                salesVelocity = 0.1; // Assume 1 unit every 10 days to drive math
                if (product.reorder_point === 0) {
                    // Note: We can't mutate the product object strictly for the DB here without update, 
                    // but for the purpose of this analysis loop, we pretend.
                    // Ideally we should update the DB, but "Analysis" is read-only usually.
                    // We'll just use a local override.
                    // reorder_point is const in the loop destructuring if I used it below?
                    // I access product.reorder_point directly.
                }
            }
            const leadTime = product.supplier?.lead_time_days || 7;

            // GATEKEEPER 1: The "Oracle" Check
            // Override if heuristic active
            const effectiveROP = (product.reorder_point === 0 && salesVelocity === 0.1) ? 5 : product.reorder_point;

            const daysCoverage = salesVelocity > 0 ? (product.current_stock / salesVelocity) : Infinity;
            const isPredictiveRisk = daysCoverage < (leadTime + 3);
            const isLowStock = product.current_stock < effectiveROP;

            if (!isLowStock && !isPredictiveRisk) {
                continue; // Healthy. Skip.
            }

            // GHOST PO FIX: Smart Draft Order Check
            // Check if we have an active PO that bridges the gap
            const activePO = await prisma.purchaseOrder.findFirst({
                where: {
                    merchant_id: merchantId, // Scoped
                    product_id: product.id,
                    status: { in: ["DRAFT", "SENT"] }
                }
            });

            if (activePO) {
                // Calc Draft Coverage
                const draftQty = activePO.total_cost / product.unit_cost; // Deriving qty from cost
                const totalStock = product.current_stock + draftQty;
                const coverageWithDraft = salesVelocity > 0 ? (totalStock / salesVelocity) : Infinity;

                if (coverageWithDraft >= (leadTime + 3)) {
                    // The Draft is sufficient to save us. Don't nag.
                    continue;
                }
                // Else: Draft is too small (Ghost PO). Proceed to agent (who should suggest Update).
            }

            // STALE CONTEXT FIX: Dynamic Debounce
            // Fetch Last Log specifically for this item (Accurate check)
            // We need to look deeper than just the last 50 global logs
            // We'll use a raw query or just fetch latest by agent_type and filter in memory if volume is low, 
            // but `findFirst` is better.

            // Note: Prisma doesn't support easy JSON filtering in `findFirst` without preview features or raw queries widely.
            // We'll trust the "Take 50" approach but optimize it to "Take 100" or just accept for this demo scale.
            // Actually, let's fetch purely for this product if we can, or just loop. 
            // Better: Fetch 200 logs to be safe.
            const recentLogsBatch = await prisma.agentAuditLog.findMany({
                where: {
                    merchant_id: merchantId,
                    agent_type: "SOURCING"
                },
                orderBy: { created_at: 'desc' },
                take: 100
            });

            const lastLogForProduct = recentLogsBatch.find(log => {
                const path = log.reasoning_path as any;
                return path?.productId === product.id || path?.related_products?.includes(product.id);
            });

            if (lastLogForProduct) {
                const now = new Date();
                const logTime = new Date(lastLogForProduct.created_at);
                const ageInHours = (now.getTime() - logTime.getTime()) / (1000 * 60 * 60);

                // Avoid repeating the same log for the same product in this run
                const isDuplicate = recentLogs.some((l: any) => l.product.id === product.id);
                if (isDuplicate) continue;

                // Check Context for Debounce Duration
                const path = lastLogForProduct.reasoning_path as any;
                const wasEscalation = path?.reasoning?.includes("ESCALATION") || path?.priority === "High";

                // STANDARD: 1 Hour
                // ESCALATED: 6 Hours (Give human time to breathe)
                const debounceThreshold = wasEscalation ? 6 : 1;

                if (ageInHours < debounceThreshold) {
                    continue;
                }
            }

            // --- OPTIMIZATION END ---


            const analysis = await sourcingAgent.analyzeInventory(product, product.supplier, salesVelocity, merchantId, activePO);

            // --- FINANCIAL INTERCEPTION (The Sovereign Firewall) ---
            const financialStamp = await financialAgent.audit(analysis, merchantId);

            // AUTO-REJECT: If Grade F, we simply DROP the virtual proposal.
            // ZOMBIE FIX: No cleanup needed, because we never created the DB record!
            if (financialStamp.grade === 'F') {
                console.log(`[Treasurer] Grade F for ${product.name}. Proposal Dropped (Virtual).`);

                // Log the rejection locally
                recentLogs.push({
                    product,
                    log: {
                        action_taken: "Financial Auto-Reject",
                        reasoning_path: { ...analysis, financialStamp } as any // Cast to any to satisfy Prisma JsonValue constraint
                    },
                    reasoning: {
                        ...analysis,
                        salesVelocity: 0,
                        recommendedAction: "REJECTED"
                    }
                });
                continue; // STOP.
            }

            // LATE BINDING REVERTED: We rely on the Sourcing Agent's Draft PO.
            // The Financial Agent has already updated this PO if downsizing occurred.
            const approvedQty = financialStamp.newQuantity;

            // Sync Analysis object ensures UI shows the Treasurer's approved amount
            analysis.orderQuantity = approvedQty;

            const draftId = analysis.purchaseOrderId;

            if (!draftId) {
                console.warn("No Draft PO ID found from Sourcing Agent. Skipping.");
                continue;
            }

            // Sync Cost if different? createDraftOrder uses unitCost * qty, so it's correct.
            // But if Finance downsized, we passed the approvedQty, so it's correct.

            // 4. Map to Director Proposal
            const proposal: DirectorProposal = {
                sourceAgent: "SOURCING",
                productId: product.id,
                action: analysis.title,
                reasoning: analysis.reasoning + `\n\n[FINANCE]: ${financialStamp.reasoning}`,
                priority: financialStamp.grade === 'A' ? "High" : analysis.riskScore, // Promote Grade A
                metadata: {
                    ...analysis,
                    salesVelocity,
                    purchaseOrderId: draftId, // Attach the newly created ID
                    financialStamp: financialStamp
                }
            };


            directorProposals.push(proposal);

            // Push to local log for return (simulating what the UI expects)
            recentLogs.push({
                product,
                // The ActionCard UI uses 'title' from the log action_taken, so we map title -> action_taken
                log: { action_taken: analysis.title, reasoning_path: analysis as any },
                reasoning: {
                    ...proposal,
                    salesVelocity: 0,
                    recommendedAction: analysis.action, // Keep technical action inside reasoning meta
                } as any,
            });
        } catch (error) {
            console.error(`Failed to analyze product ${product.name} (${product.id}):`, error);
            // Continue to next product
        }
    }

    // 3. Submit to Director for Orchestration (Deduplication, Synthesis, Execution)
    await director.process(directorProposals, merchantId);

    return recentLogs;
}
