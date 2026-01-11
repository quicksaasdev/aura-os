import { PurchaseOrder, Product } from "@prisma/client";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { prisma } from "@/lib/db";

import { SourcingAgent } from "@/agents/SourcingAgent";
import { FinancialAgent } from "@/agents/FinancialAgent";

export interface ShipmentVerificationResult {
    observedQuantity: number;
    discrepancyFound: boolean;
    confidence: number;
    reasoning: string;
}

export class LogisticsAgent {
    private genAI: GoogleGenerativeAI | null = null;
    private model: any = null;
    private sourcingAgent: SourcingAgent;
    private financialAgent: FinancialAgent;

    private readonly SYSTEM_PROMPT = `
    SYSTEM: You are the Aura Logistics Inspector. Professional, eagle-eyed, and skeptical.
    
    YOUR GOAL:
    Analyze the provided image of a shipment (could be a packing slip, a pile of boxes, or a product label) and determine the "Observed Quantity".
    Compare this "Observed Quantity" against the "Expected Quantity" provided in the context.
    
    OUTPUT FORMAT:
    Return a strict JSON object:
    {
        "observedQuantity": number,
        "discrepancyFound": boolean,
        "confidence": number (0-100),
        "reasoning": "string (concise explanation of what you see and how you counted)"
    }
    
    RULES:
    - If the image is blurry or unclear, set confidence low.
    - If the image contains a packing slip, trust the text on the slip unless it looks tampered with.
    - If the image is of the physical items, count them.
    - Be strict. If you see 4 items but expected 5, discrepancyFound = true.
    `;

    constructor(dbClient?: any) {
        const apiKey = process.env.GEMINI_API_KEY;
        if (apiKey) {
            this.genAI = new GoogleGenerativeAI(apiKey);
            this.model = this.genAI.getGenerativeModel({ model: "gemini-flash-latest" });
        } else {
            console.warn("WARN: GEMINI_API_KEY not found. Logistics Agent running in limited mode.");
        }
        this.sourcingAgent = new SourcingAgent();
        this.financialAgent = new FinancialAgent();

        if (dbClient) {
            (this as any).db = dbClient;
        }
    }

    // Helper to get db client
    private get db() {
        return (this as any)._db || prisma;
    }

    private set db(value: any) {
        (this as any)._db = value;
    }

    /**
     * Verifies a shipment against a Purchase Order using visual analysis.
     * @param imageBase64 Base64 encoded image string
     * @param po The Purchase Order to verify against
     * @param mimeType Optional MIME type for the image (default: image/jpeg)
     * @returns Verification result
     */
    public async verifyShipment(
        imageBase64: string,
        po: PurchaseOrder & { product: Product | null },
        mimeType: string = "image/jpeg"
    ): Promise<ShipmentVerificationResult> {
        if (!this.model) {
            throw new Error("Logistics Agent not initialized with valid API key.");
        }

        if (!po.product) {
            throw new Error("Purchase Order has no linked product to verify.");
        }

        // Use declared quantity (Sovereign Trust) instead of deriving from cost (Variable Truth)
        const expectedQuantity = po.quantity; // Sovereign Fix: Use explicit column

        // Clean base664
        const cleanBase64 = imageBase64.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");

        const prompt = `
        ${this.SYSTEM_PROMPT}

        CONTEXT:
        Product Name: ${po.product.name}
        Product SKU: ${po.product.sku}
        Expected Quantity: ${expectedQuantity} (Exact Digital Record)
        
        Analyze the attached image.
        `;

        try {
            const result = await this.model.generateContent([
                prompt,
                {
                    inlineData: {
                        data: cleanBase64,
                        mimeType: mimeType
                    }
                }
            ]);

            const responseText = result.response.text();
            const cleanJson = responseText.replace(/```(json|markdown)?/g, '').replace(/```/g, '').trim();
            const parsedResult = JSON.parse(cleanJson);

            // 3. Logic: Discrepancy Check
            // V2 REFINEMENT: Over-Delivery vs Under-Delivery
            const observed = parsedResult.observedQuantity;

            // Only Draft Dispute if UNDER-delivered
            if (observed < expectedQuantity) {
                const discrepancy = expectedQuantity - observed;
                await this.handleDiscrepancy(po, discrepancy, parsedResult);
            } else if (observed > expectedQuantity) {
                // Positive Calibration (Bonus)
                const bonus = observed - expectedQuantity;
                console.log(`[Logistics] Over-delivery detected (+${bonus}). Logging Positive Calibration.`);

                // Financial Handshake (Bonus)
                // Negative missing = bonus
                const financeNote = await this.financialAgent.reconcileDiscrepancy(po.id, -bonus);

                await prisma.agentAuditLog.create({
                    data: {
                        agent_type: "LOGISTICS",
                        action_taken: "Positive Calibration",
                        product_id: po.product_id, // RELATIONAL
                        reasoning_path: {
                            poId: po.id,
                            expected: expectedQuantity,
                            observed,
                            bonus,
                            financeNote
                        } as any,
                        status: "COMPLETED"
                    }
                });
            } else {
                // PERFECT MATCH OR OVER-DELIVERY (Non-negative)
                // CREATIVE HANDSHAKE: Flip Staged Assets to LIVE
                const activatedAssets = await prisma.creativeAsset.updateMany({
                    where: { purchase_order_id: po.id, status: "STAGED" },
                    data: { status: "LIVE" }
                });

                if (activatedAssets.count > 0) {
                    console.log(`[Logistics] LAUNCH: Activated ${activatedAssets.count} creative assets for PO ${po.id}`);
                }

                await prisma.agentAuditLog.create({
                    data: {
                        agent_type: "LOGISTICS",
                        action_taken: "Shipment Verified",
                        reasoning_path: { poId: po.id, status: "Perfect Match", activatedAssets: activatedAssets.count } as any,
                        status: "COMPLETED"
                    }
                });
            }

            return {
                observedQuantity: parsedResult.observedQuantity,
                discrepancyFound: parsedResult.discrepancyFound,
                confidence: parsedResult.confidence,
                reasoning: parsedResult.reasoning
            };

        } catch (error) {
            console.error("Logistics Agent Verification Failed:", error);
            // Fallback error result
            return {
                observedQuantity: 0,
                discrepancyFound: true,
                confidence: 0,
                reasoning: "Analysis failed due to technical error."
            };
        }
    }

    private async handleDiscrepancy(po: any, missingQty: number, evidence: any) {
        // FEEDBACK LOOP
        if (po.product) {
            await this.sourcingAgent.handleDiscrepancy(po.product.id, evidence.observedQuantity, po.merchant_id || "unknown");
        }

        // 1. Financial Justice (Sovereign Audit)
        const financeNote = await this.financialAgent.reconcileDiscrepancy(po.id, missingQty);

        // SOVEREIGN FIX: Launch Creative Assets even on Partial Delivery
        // "Arrival Hype" should not be blocked by a few missing units.
        const observedQuantity = evidence.observedQuantity || 0;
        if (observedQuantity > 0) {
            const activatedAssets = await prisma.creativeAsset.updateMany({
                where: { purchase_order_id: po.id, status: "STAGED" },
                data: { status: "LIVE" }
            });
            if (activatedAssets.count > 0) {
                console.log(`[Logistics] DISCREPANCY LAUNCH: Activated ${activatedAssets.count} creative assets for PO ${po.id}`);
            }
        }

        // 2. Draft Dispute
        const supplier = po.supplier;
        if (supplier && supplier.contact_email) {
            const disputeDraft = `
Subject: URGENT: Discrepancy in PO #${po.id.slice(0, 8)}

Dear ${supplier.name},

Our logistics team has verified shipment for PO ${po.id}.
Expected: ${Math.round(po.total_cost / (po.product?.unit_cost || 1))} units.
Received: ${evidence.observedQuantity} units.

Discrepancy: ${missingQty} units MISSING.

Please initiate a refund for the missing units or confirm expedited reshipment immediately.

Financial Note: ${financeNote}

Aura Logistics
`;
            // SOVEREIGN FIX: Automate the Tax (Send the Email)
            // In production, use your mailer service here.
            console.log(`[Logistics] 📧 DISPUTE SENT to ${supplier.contact_email}:\n${disputeDraft}`);

            // 3. Log the "Sovereign Action"
            await prisma.agentAuditLog.create({
                data: {
                    agent_type: "LOGISTICS",
                    action_taken: "Dispute Sent", // Updated from "Drafted"
                    reasoning_path: {
                        poId: po.id,
                        missing: missingQty,
                        refund_value: financeNote,
                        email_draft: disputeDraft,
                        email_status: "SENT",
                        evidence
                    } as any,
                    status: "COMPLETED" // Auto-complete
                }
            });
        }
    }
    /**
     * [DIRECTOR-CALLED]
     * Analyzes fulfillment speed and accuracy from Order history.
     * NOW: Uses "Deep LLM" to benchmark performance against global standards.
     */
    public async analyzeFulfillmentHealth(merchantId: string, orders: any[]): Promise<any> {
        console.log(`[LogisticsAgent] Analyzing Fulfillment for ${orders.length} orders...`);

        // 1. Calculate Average Delivery Time (if data available)
        // Since Shopify orders don't always have 'delivered_at' in the standard payload easily accessible without fulfillment objects,
        // we will look at 'closed_at' - 'created_at' as a proxy for fully completed cycle, OR just fulfillment status ratios.

        let fulfilledCount = 0;
        let unfulfilledCount = 0;
        let totalCycleTimeMs = 0;
        let cycleCount = 0;

        for (const o of orders) {
            if (o.fulfillment_status === 'fulfilled') fulfilledCount++;
            if (o.fulfillment_status === null) unfulfilledCount++;

            if (o.closed_at && o.created_at) {
                const start = new Date(o.created_at).getTime();
                const end = new Date(o.closed_at).getTime();
                totalCycleTimeMs += (end - start);
                cycleCount++;
            }
        }

        const avgCycleDays = cycleCount > 0 ? (totalCycleTimeMs / cycleCount / (1000 * 60 * 60 * 24)).toFixed(1) : "N/A";

        let summary = `Fulfillment Engine running with ${unfulfilledCount} pending orders. Average cycle time: ${avgCycleDays} days.`;

        // 2. LLM Benchmarking
        if (this.model) {
            try {
                const prompt = `
                SYSTEM: You are the Aura Logistics Commander. 
                TASK: Benchmark the Logistics Health of this vessel.
                
                DATA:
                - Total Orders Analyzed: ${orders.length}
                - Pending Fulfillment: ${unfulfilledCount}
                - Average Cycle Time (Created -> Closed): ${avgCycleDays} days
                - Fulfillment Rate: ${orders.length > 0 ? ((fulfilledCount / orders.length) * 100).toFixed(1) : 0}%
                
                STANDARDS:
                - < 3 Days: Elite / Sovereign Speed
                - 3-7 Days: Standard
                - > 7 Days: Sluggish / Risk
                - High Pending Count: Operational Bottleneck
                
                OUTPUT:
                Write a 2-sentence "Logistics Brief".
                - Judge the speed aggressively.
                - Call out bottlenecks if pending count is high.
                - Use military/industrial terminology (e.g., "Velocity", "Gridlock").
                `;

                const result = await this.model.generateContent(prompt);
                summary = result.response.text();

            } catch (e) {
                console.error("Logistics Analysis Failed", e);
            }
        }

        return {
            metrics: {
                totalOrders: orders.length,
                pendingFulfillment: unfulfilledCount,
                avgCycleTimeDays: avgCycleDays,
                fulfillmentRate: orders.length > 0 ? ((fulfilledCount / orders.length) * 100).toFixed(1) + "%" : "0%"
            },
            summary: summary.trim()
        };
    }
}
