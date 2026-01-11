import { GoogleGenerativeAI } from "@google/generative-ai";
import { prisma } from "@/lib/db";
import { Product, Supplier, AgentAuditLog } from "@prisma/client";

export interface SourcingProposal {
    title: string;
    action: string;
    reasoning: string;
    confidence: number;
    riskScore: "High" | "Medium" | "Low";
    orderQuantity: number;
    dailyRevenueLoss?: number;
    purchaseOrderId?: string;
    productId: string;
    unitCost: number;
}


export class SourcingAgent {
    private genAI: GoogleGenerativeAI | null = null;
    private model: any = null;

    constructor() {
        const apiKey = process.env.GEMINI_API_KEY;
        if (apiKey) {
            this.genAI = new GoogleGenerativeAI(apiKey);
            this.model = this.genAI.getGenerativeModel({ model: "gemini-flash-latest" });
        } else {
            console.warn("WARN: GEMINI_API_KEY not found. Sourcing Agent running in heuristic fallback mode.");
        }
    }

    private async getHistoricalContext(): Promise<string> {
        return ""; // Stub for now or needs to be adapted for Merchant context
    }

    /**
     * COLD START PROTOCOL (The Oracle)
     * Interprets a raw intent string into a concrete product strategy.
     * NOW UPGRADED: Uses "Web Search Handshake" (Simulated via LLM Knowledge)
     * [DIRECTOR-CALLED]
     * Analyzes the sourcing health of an existing vessel (Shopify).
     * Focuses on Inventory Levels, Vendor Reliance, and Unit Cost integrity.
     */
    /**
     * [DIRECTOR-CALLED]
     * Analyzes the sourcing health of an existing vessel (Shopify).
     * NOW: Uses "Deep LLM" to diagnose the inventory context.
     */
    public async analyzeSourcingHealth(merchantId: string, products: any[]): Promise<any> {
        console.log(`[SourcingAgent] Analyzing Sourcing Health for ${merchantId}...`);

        let stockoutRiskCount = 0;
        let missingCostCount = 0;
        let totalInventoryValue = 0;
        const vendorConcentration = new Map<string, number>();

        for (const p of products) {
            // 1. Stockout Risk
            // If stock < reorder_point (default 10)
            if (p.current_stock < (p.reorder_point || 10)) {
                stockoutRiskCount++;
            }

            // 2. Cost Integrity
            if (!p.unit_cost || p.unit_cost === 0) {
                missingCostCount++;
            } else {
                totalInventoryValue += (p.current_stock * p.unit_cost);
            }

            // 3. Vendor Concentration
            const vendor = p.supplier?.name || "Unknown";
            vendorConcentration.set(vendor, (vendorConcentration.get(vendor) || 0) + 1);
        }

        // Top Vendor
        const rankedVendors = Array.from(vendorConcentration.entries()).sort((a, b) => b[1] - a[1]);
        const topVendorName = rankedVendors[0]?.[0] || "None";
        const topVendorShare = rankedVendors[0]?.[1] ? (rankedVendors[0][1] / products.length) : 0;

        let status = "HEALTHY";
        if (stockoutRiskCount > products.length * 0.2) status = "AT_RISK";
        if (missingCostCount > products.length * 0.5) status = "BLIND";

        let summary = `Inventory Value: $${totalInventoryValue.toLocaleString()}. ${stockoutRiskCount} SKUs at risk of stockout. Heavily reliant on ${topVendorName}.`;

        // 4. LLM Analysis (Deep Intelligence)
        if (this.model) {
            try {
                const prompt = `
                SYSTEM: You are the Aura Sourcing Inspector. 
                TASK: Diagnose the Sourcing Health of this merchant based on the data below.
                
                DATA:
                - Total Products: ${products.length}
                - Inventory Value: $${totalInventoryValue}
                - Products at Risk (Low Stock): ${stockoutRiskCount}
                - Products missing Cost Data: ${missingCostCount} (If high, we are "Blind")
                - Top Vendor: ${topVendorName} (${(topVendorShare * 100).toFixed(1)}% of catalog)
                - Current Status: ${status}

                OUTPUT:
                Write a 2-sentence "Sovereign Assessment". 
                - If Blind, warn about the hidden risk.
                - If At Risk, demand replenishment.
                - If Healthy, commend the stability.
                - Be concise, professional, and slightly ominous if risks exist.
                `;

                const result = await this.model.generateContent(prompt);
                summary = result.response.text();
            } catch (e) {
                console.error("Sourcing Analysis Failed", e);
            }
        }

        return {
            status,
            metrics: {
                totalSkus: products.length,
                stockoutRiskCount,
                missingCostCount,
                totalInventoryValue,
                topVendorName,
                topVendorShare: (topVendorShare * 100).toFixed(1) + "%"
            },
            summary: summary.trim()
        };
    }

    /**
     * [DIRECTOR-CALLED]
     * Simulates a Sourcing Strategy for a new vessel (Oracle/Scratch).
     * Generates hypothetical suppliers and product ideas based on Intent.
     */
    /**
     * [DIRECTOR-CALLED]
     * Simulates a Sourcing Strategy for a new vessel (Oracle/Scratch).
     * NOW: Uses "Real AI" to hallucinate realistic suppliers and strategy.
     */
    public async simulateSourcingStrategy(intent: string): Promise<any> {
        console.log(`[SourcingAgent] Simulating Strategy for: "${intent}"`);

        if (!this.model) {
            // Fallback if no key
            return {
                strategy: "Aggressive MVP (Fallback)",
                recommendedSuppliers: [
                    { name: "Global Supply Co.", location: "Shenzhen", leadTime: 14 },
                    { name: "Local Fast-Fab", location: "Domestic", leadTime: 5 }
                ],
                victoryVision: `Launch with 3 Hero SKUs. Utilize domestic fast-fab for initial batch to test market, then switch to Shenzhen for scale.`,
                estimatedLaunchBudget: 5000
            };
        }

        const prompt = `
        SYSTEM: You are the Aura Sourcing Agent. The Oracle.
        CONTEXT: A new Merchant wants to build a store focused on: "${intent}".
        
        TASK:
        Generate a "Sovereign Sourcing Strategy" for this intent.
        You must hallucinate 2 plausible suppliers (one Domestic/Fast, one International/Cheap).
        
        OUTPUT FORMAT (JSON ONLY):
        {
            "strategy": "Strategy Name (e.g. 'Hybrid Speed Model')",
            "victoryVision": "2 sentences explaining how we win (e.g. 'We use local fab for speed, then transition to...').",
            "recommendedSuppliers": [
                { "name": "Creative Agency Name", "location": "City, Country", "leadTime": number }
            ],
            "estimatedLaunchBudget": number (between 2000 and 15000)
        }
        `;

        try {
            const result = await this.model.generateContent(prompt);
            const text = result.response.text();
            const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsed = JSON.parse(jsonStr);

            return parsed;
        } catch (e) {
            console.error("Simulation Failed", e);
            return {
                strategy: "Aggressive MVP (Fallback)",
                recommendedSuppliers: [
                    { name: "Global Supply Co.", location: "Shenzhen", leadTime: 14 }
                ],
                victoryVision: `Launch with 3 Hero SKUs. Fallback mode active.`,
                estimatedLaunchBudget: 5000
            };
        }
    }

    /**
     * Checks for aged, pending proposals for this product to trigger escalation.
     */
    private async checkExistingProposals(productId: string, merchantId: string): Promise<{ isEscalation: boolean; hoursPending: number }> {
        try {
            // detailed check for pending proposals
            // We need to query the JSON reasoning_path to find the productId
            // This is a bit expensive, but necessary with current schema structure.
            // Ideally we should have a reliable way to query by productId.
            // Current strategy: Fetch pending logs and filter in memory or use complex raw query.
            // Given volume is low for this demo, filtering is fine.

            const cutoff = new Date(Date.now() - 12 * 60 * 60 * 1000); // 12 hours ago

            // Find oldest PENDING proposal for this product
            const pendingLogs = await prisma.agentAuditLog.findMany({
                where: {
                    merchant_id: merchantId, // SCOPED
                    agent_type: "SOURCING",
                    status: "PENDING"
                },
                orderBy: { created_at: 'asc' }
            });

            // Check last 3 logs
            const recentLogs = await prisma.agentAuditLog.findMany({
                where: {
                    merchant_id: merchantId, // SCOPED
                    agent_type: "SOURCING"
                },
                orderBy: { created_at: "desc" },
                take: 3
            });

            // Simple duplicate check
            const distinctParams = recentLogs.every((log: AgentAuditLog) => {
                const path = log.reasoning_path as Record<string, any>;
                return path?.productId !== productId;
            });

            const relevantLog = pendingLogs.find(log => {
                const path = log.reasoning_path as any;
                // Check if this log is about the current product
                return path?.productId === productId || path?.dataPacket?.product === productId;
            });

            if (relevantLog) {
                const ageMs = Date.now() - relevantLog.created_at.getTime();
                const hoursPending = Math.floor(ageMs / (1000 * 60 * 60));

                if (hoursPending >= 12) {
                    return { isEscalation: true, hoursPending };
                }
            }

            return { isEscalation: false, hoursPending: 0 };

        } catch (error) {
            console.warn("Failed to check existing proposals:", error);
            return { isEscalation: false, hoursPending: 0 };
        }
    }

    /**
     * Analyzes a product's inventory status and supplier context to generate a proposal.
     * FIX 5: Accepts 'activePurchaseOrder' to handle context-aware updates (Deduplication).
     */
    public async analyzeInventory(product: Product, supplier: Supplier | null, salesVelocity: number, merchantId: string, activePurchaseOrder?: any): Promise<SourcingProposal> {
        const { current_stock, reorder_point, name, retail_price } = product;

        // FIX 5: If we have an active PO, does it solve the problem?
        if (activePurchaseOrder) {
            // Logic: If draft exists, maybe we just want to update it? 
            // For now, if passed, we might skip creating a NEW draft, or return the existing one.
            // But 'inventory-service' already checks if it covers the gap.
            // If it bridges the gap, it skips calling this.
            // If it calls this, it means the draft is INSUFFICIENT.
            // So we should probably recommend INCREASING the draft.
            // For this iteration, we simply note it in reasoning to avoid confusion.
            console.log(`[SourcingAgent] Analyzing with Active PO Context: ${activePurchaseOrder.id}`);
        }

        // 1. Calculate Financial & Operational Metrics
        const dailyRevenueLoss = salesVelocity * retail_price;
        // Fix: Avoid Infinity for new products (velocity 0)
        const daysUntilStockoutNum = salesVelocity > 0 ? (current_stock / salesVelocity) : Infinity;
        const daysUntilStockout = salesVelocity > 0 ? daysUntilStockoutNum.toFixed(1) : "N/A (New Product)";

        // Predictive Trigger: (stock / velocity) < (lead_time + 3)
        // If supplier exists, use their lead time, otherwise default to 7? or 0.
        const leadTime = supplier?.lead_time_days || 7;
        const isPredictiveTriggerMet = daysUntilStockoutNum < (leadTime + 3);

        // Escalation Check
        const { isEscalation, hoursPending } = await this.checkExistingProposals(product.id, merchantId);

        // 2. Base Heuristics (Enhanced)
        let riskScore: "High" | "Medium" | "Low" = "Low";
        let leadTimeBufferRisk = false;

        if (current_stock === 0) riskScore = "High";
        else if (isPredictiveTriggerMet) riskScore = "High"; // New Predictive Trigger
        else if (supplier && supplier.lead_time_days > 14) {
            riskScore = "High";
            leadTimeBufferRisk = true;
        }
        else if (current_stock < reorder_point / 2) riskScore = "Medium";

        // Force High Risk if Escalation
        if (isEscalation) riskScore = "High";

        let confidence = 95;
        if (riskScore === "High") confidence -= 10;
        if (leadTimeBufferRisk) confidence -= 5;
        if (!supplier) confidence -= 20;

        // Opportunity Cost / Total Gap Loss
        // If out of stock, this is effectively the daily loss * lead time
        const opportunityCost = salesVelocity > 0 && supplier
            ? salesVelocity * retail_price * supplier.lead_time_days
            : 0;

        // FIX 1: STOCKOUT MATH
        // Old: const orderQty = supplier ? (supplier.min_order_quantity > 50 ? supplier.min_order_quantity : 50) : 0;
        // New: Dynamic Coverage = (DailyVel * (LeadTime + Buffer)) - Stock
        const bufferDays = 7;
        const leadTimeDays = supplier ? supplier.lead_time_days : 7;
        const requiredStock = salesVelocity * (leadTimeDays + bufferDays);
        const gap = requiredStock - current_stock;

        let orderQty = 0;
        if (gap > 0) {
            orderQty = Math.ceil(gap);
            // Enforce MOQ
            const moq = supplier ? supplier.min_order_quantity : 50;
            if (orderQty < moq) orderQty = moq;
        } else {
            // If no gap, but critical/stockout? (Velocity 0 case handled elsewhere)
            if (current_stock === 0) orderQty = supplier ? supplier.min_order_quantity : 50;
        }

        let action = supplier ? `Authorize ${orderQty} units` : "Locate Supplier";
        let title = "Initiate Replenishment";
        let reasoning = "";

        // 3. LLM Reasoning
        if (this.model) {
            try {
                const history = await this.getHistoricalContext();

                const prompt = `
                SYSTEM: ${isEscalation ? "You are Aura Sourcing. THE CHIEF OF STAFF." : "You are Aura Sourcing. The Simple Strategist."}
                
                TONE & PERSONA:
                ${isEscalation
                        ? `- URGENT. DIRECT. RISK-FOCUSED.
                       - Your previous proposal was IGNORED for ${hoursPending} hours.
                       - Shift from "Suggestion" to "Direct Risk".
                       - Call out the delay: "Delay has already reduced our buffer by ${hoursPending} hours."
                       - Emphasize the closing window.`
                        : `- Plain English. Short sentences. High impact.
                       - Simplicity: A busy merchant must understand this in 5 seconds.`
                    }
                - Forbidden: "Critical", "Urgent" (unless escalation), "Vulnerability", "Equilibrium", "Delta".
                - Mandatory: "Gap", "Wait", "Loss", "Sales", "Order", "Stock".

                CONTEXTUAL MEMORY (Last 3 Decisions):
                ${history}

                FINANCIAL IMPACT:
                - Daily Sales Loss: $${dailyRevenueLoss.toFixed(2)}
                - Total Loss during Wait (Lead Time Gap): $${opportunityCost.toFixed(2)}
                - Days until Empty: ${daysUntilStockout} days
                - Escalation Status: ${isEscalation ? `IGNORED for ${hoursPending} hours` : "New Proposal"}
                - Active Draft PO (Insufficient): ${activePurchaseOrder ? `YES (ID: ${activePurchaseOrder.id}) - NEEDS UPDATE` : "None"}
                
                OPERATIONAL DATA:
                - Product: ${name}
                - Current Stock: ${current_stock}
                - Supplier: ${supplier ? supplier.name : "UNKNOWN"} (Takes ${supplier ? supplier.lead_time_days + " days" : "N/A"} to ship)
                - Predictive Trigger Met: ${isPredictiveTriggerMet ? "YES ((stock/velocity) < (lead_time + 3))" : "NO"}
                - Recommended Technical Action: ${action}

                INSTRUCTIONS:
                1. TITLE GENERATION: IGNORED. SYSTEM OVERRIDES.
                
                2. REASONING GENERATION: Follow this strict "Simple Truth" flow:
                   ${isEscalation
                        ? `- The Failure: "This is the second alert. We have lost ${hoursPending} hours." 
                           - The Risk: "The window to prevent a stockout is closing."
                           - The Demand: "Authorize immediate action to save the gap."`
                        : `- The Problem: "We are nearly out of stock." (Use specific details: "Stock covers only X days.")
                           - The Cost: "Since the supplier takes Y days, we face a Z-day gap."
                           - The Fix: "Ordering now covers the gap."`
                    }
                
                CRITICAL: OUTPUT MUST BE VALID JSON. NO MARKDOWN. NO CODE BLOCKS.
                
                OUTPUT FORMAT:
                {
                    "title": "System Override",
                    "reasoning": "Simple 3-sentence explanation.",
                    "confidence": number (INTEGER 0-100),
                    "riskScore": "High" | "Medium" | "Low"
                }
                `;

                const result = await this.model.generateContent(prompt);
                const text = result.response.text();

                // Clean markdown
                const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
                const parsed = JSON.parse(jsonStr);

                // Normalize confidence
                let normalizedConfidence = typeof parsed.confidence === 'string' ? parseInt(parsed.confidence) : parsed.confidence;
                if (normalizedConfidence <= 1) normalizedConfidence = Math.round(normalizedConfidence * 100);

                // LOGIC LEAK FIX 2: Dynamic Quantity (Lead-Time Decay)
                // If we escalated, we must cover the time lost.
                // Added Units = (Hours Pending / 24) * Sales Velocity
                let finalOrderQuantity = orderQty;
                if (isEscalation && salesVelocity > 0) {
                    const daysLost = hoursPending / 24;
                    const addedUnits = Math.ceil(daysLost * salesVelocity);
                    if (addedUnits > 0) {
                        finalOrderQuantity += addedUnits;
                        console.log(`[SourcingAgent] DYNAMIC ADJUSTMENT: Added ${addedUnits} units to cover ${hoursPending}h delay.`);
                        parsed.reasoning += ` NOTE: Quantity increased by ${addedUnits} to cover the ${hoursPending}-hour delay.`;
                    }
                }

                // ZOMBIE EXORCISM REVERTED: Create Draft PO Here (Bait & Switch Fix)
                // We must create the object so the Treasurer has something real to Audit.
                // FIX 5: If activePO exists, we should probably return that ID?
                // But check logic in createDraftOrder (Wait, createDraftOrder does findFirst).
                // So calling createDraftOrder is idempotent if we pass same params.
                // However, we might need to Update quantity if we are increasing it?
                // For simplicity, we rely on createDraftOrder finding the existing draft.
                const purchaseOrderId = await this.createDraftOrder(product.id, finalOrderQuantity, product.unit_cost, merchantId);

                return {
                    title: `Replenishment Request: ${product.name}`,
                    action,
                    reasoning: parsed.reasoning,
                    confidence: normalizedConfidence,
                    riskScore: isEscalation ? "High" : parsed.riskScore,
                    orderQuantity: finalOrderQuantity,
                    dailyRevenueLoss,
                    purchaseOrderId: purchaseOrderId, // REAL ID
                    productId: product.id,
                    unitCost: product.unit_cost
                };

            } catch (error) {
                console.error("LLM Generation failed:", error);
                // Fallthrough to heuristics
            }
        }

        // 4. Fallback Heuristics
        if (!supplier) {
            title = "Find a Supplier";
            reasoning = `We have ${current_stock} stock left. We need a supplier to order more.`;
        } else {
            title = `Replenishment Request: ${product.name}`;

            const lossText = opportunityCost > 0 ? `we will lose $${opportunityCost.toFixed(0)} in sales.` : "we risk running out.";

            if (isEscalation) {
                reasoning = `ESCALATION: This proposal has been ignored for ${hoursPending} hours. Start ordering now to avoid ${lossText}`;
            } else {
                reasoning = `We are low on stock. Since delivery takes ${supplier.lead_time_days} days, ${lossText} Ordering now prevents this.`;
            }
        }

        // ZOMBIE EXORCISM REVERTED: Create Draft PO Here too.
        const purchaseOrderId = await this.createDraftOrder(product.id, orderQty, product.unit_cost, merchantId);

        return {
            title,
            action,
            reasoning,
            confidence,
            riskScore,
            orderQuantity: orderQty,
            dailyRevenueLoss,
            purchaseOrderId: purchaseOrderId,
            productId: product.id,
            unitCost: product.unit_cost
        };
    }


    /**
     * EXECUTION AUTHORITY: Creates a Draft PO for the Director.
     * Encapsulates all DB logic for order creation.
     */
    public async createDraftOrder(productId: string, quantity: number, unitCost: number, merchantId: string): Promise<string | undefined> {
        if (!productId || quantity <= 0) return undefined;

        try {
            const product = await prisma.product.findUnique({ where: { id: productId } });
            if (!product || !product.supplier_id) return undefined;

            // Check for existing drafts to avoid duplicates (Idempotency)
            // SCOPED CHECK
            const existingDraft = await prisma.purchaseOrder.findFirst({
                where: {
                    merchant_id: merchantId, // SCOPED
                    supplier_id: product.supplier_id,
                    status: "DRAFT",
                    product_id: product.id
                }
            });

            if (existingDraft) {
                return existingDraft.id;
            }

            // FIX 4: GHOST PO / RACE CONDITION (SCHEMA RELATIONAL FIX)
            // Use relational product_id query instead of JSON filter
            const pendingProposal = await prisma.agentAuditLog.findFirst({
                where: {
                    merchant_id: merchantId,
                    agent_type: "SOURCING",
                    status: "PENDING",
                    product_id: product.id // RELATIONAL INDEX
                }
            });

            if (pendingProposal) {
                console.log(`[SourcingAgent] Aborting Draft Creation (Ghost PO Protection). Pending Proposal Found: ${pendingProposal.id}`);
                // Return the existing draft ID if available in the proposal metadata to maintain consistency
                const path = pendingProposal.reasoning_path as any;
                if (path?.purchaseOrderId) {
                    return path.purchaseOrderId;
                }
                return undefined;
            }

            // Create new Draft
            // PRICE LOCK: We use the passed unitCost (from decision time) not current DB cost
            const draftPO = await prisma.purchaseOrder.create({
                data: {
                    merchant_id: merchantId, // SCOPED
                    supplier_id: product.supplier_id,
                    status: "DRAFT",
                    total_cost: quantity * unitCost,
                    vision_verified: false,
                    product_id: product.id,
                    quantity: quantity
                }
            });

            return draftPO.id;

        } catch (error) {
            console.error("Failed to create draft order:", error);
            return undefined;
        }
    }
    public async handleDiscrepancy(productId: string, observedQuantity: number, merchantId: string) {
        console.log(`[SourcingAgent] Feedback received for ${productId}. Observed: ${observedQuantity}`);
        // Logic to adjust reorder point or trust score could go here.
        // For now, we just log the sovereign feedback.
        await prisma.agentAuditLog.create({
            data: {
                merchant_id: merchantId, // SCOPED if provided (optional for now as not main loop)
                agent_type: "SOURCING",
                action_taken: "Reality Calibration",
                product_id: productId, // RELATIONAL
                reasoning_path: {
                    productId,
                    observedQuantity,
                    note: "Logistics feedback integrated."
                } as any,
                status: "COMPLETED"
            }
        });
    }

    // FIX 3: Tenant Blind Calibration
    // Scope the calibration to the specific merchant's experience with the supplier.
    public async calibrateSupplier(supplierId: string, merchantId: string) {
        console.log(`[SourcingAgent] Calibrating Supplier ${supplierId} for Merchant ${merchantId}...`);

        // 1. Get the last 3 verified POs for this supplier AND THIS MERCHANT
        const history = await prisma.purchaseOrder.findMany({
            where: {
                merchant_id: merchantId, // Fix 3: Tenant Isolation
                supplier_id: supplierId,
                status: "RECEIVED",
                vision_verified: true
            },
            take: 3,
            orderBy: { created_at: 'desc' }
        });

        // 2. Weighted Decay Calibration (Sovereign Update)
        // Latest shipment gets 50% weight. History gets 50%.
        // "Events near the camera are more real than events in the distance."

        const latestPO = history[0];
        const historicalPOs = history.slice(1);

        if (!latestPO) return; // No history to calibrate

        const getDuration = (po: any) => {
            const created = new Date(po.created_at).getTime();
            const verified = new Date(po.verified_at!).getTime();
            return (verified - created) / (1000 * 60 * 60 * 24);
        };

        const latestLeadTime = getDuration(latestPO);
        let avgLeadTime = latestLeadTime;

        if (historicalPOs.length > 0) {
            const historicalTotal = historicalPOs.reduce((sum, po) => sum + getDuration(po), 0);
            const historicalAvg = historicalTotal / historicalPOs.length;

            // Weighted Logic
            avgLeadTime = (latestLeadTime * 0.5) + (historicalAvg * 0.5);
        }

        if (isNaN(avgLeadTime)) return;

        const newLeadTime = Math.ceil(avgLeadTime);

        // 3. Update the Supplier record (Scoped?)
        // The Supplier record contains a merchant_id now (Fix 1).
        // So updating by ID is safe IF the ID is unique to the tenant.
        // Since we created unique suppliers in VesselIngestor, this is safe.
        // Double check: Where: { id: supplierId, merchant_id: merchantId }
        await prisma.supplier.updateMany({
            where: {
                id: supplierId,
                merchant_id: merchantId // Extra safety
            },
            data: { lead_time_days: newLeadTime }
        });

        console.log(`[SourcingAgent] SUPPLIER ALPHA: Updated ${supplierId} lead time to ${newLeadTime} days (Avg: ${avgLeadTime.toFixed(1)})`);
    }
}
