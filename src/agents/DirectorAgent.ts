import { prisma } from "@/lib/db";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { AgentAuditLog } from "@prisma/client";
import { CreativeAgent } from "@/agents/CreativeAgent";
import { SourcingAgent } from "@/agents/SourcingAgent";

export interface DirectorProposal {
    sourceAgent: "SOURCING" | "CREATIVE";
    productId: string;
    action: string;
    reasoning: string;
    priority: "High" | "Medium" | "Low";
    metadata?: any;
}

export class DirectorAgent {
    private genAI: GoogleGenerativeAI | null = null;
    private model: any = null;
    private creativeAgent: CreativeAgent;
    private sourcingAgent: SourcingAgent;

    constructor() {
        const apiKey = process.env.GEMINI_API_KEY;
        if (apiKey) {
            this.genAI = new GoogleGenerativeAI(apiKey);
            this.model = this.genAI.getGenerativeModel({ model: "gemini-flash-latest" });
        }
        this.creativeAgent = new CreativeAgent();
        this.sourcingAgent = new SourcingAgent();
    }

    /**
     * THE MAGNUM OPUS: Blueprint Generation
     * Orchestrates all agents to analyze the Vessel State and produce a Sovereign Blueprint.
     */
    public async generateBlueprint(intent: string, source: string, merchantId: string): Promise<any> {
        console.log(`[DirectorAgent] 🎬 ACTION: Generate Blueprint for ${merchantId} [${source}]`);

        if (source === 'SHOPIFY') {
            return this.generateInsightBlueprint(merchantId);
        } else {
            return this.generateRoadmapBlueprint(intent);
        }
    }

    /**
     * The "Insight" Path: Analyzes real data.
     */
    /**
     * The "Insight" Path: Analyzes real data.
     * NOW: Orchestrates the "Council of Agents" and synthesizes their Deep Intelligence.
     */
    private async generateInsightBlueprint(merchantId: string): Promise<any> {
        // 1. Fetch Vessel State (The Truth)
        const products = await prisma.product.findMany({ where: { merchant_id: merchantId }, include: { supplier: true } });
        const orders = await prisma.purchaseOrder.findMany({ where: { merchant_id: merchantId } });
        const account = await prisma.financialAccount.findUnique({ where: { merchant_id: merchantId } });
        const customers = await prisma.customer.findMany({ where: { merchant_id: merchantId } });

        // 2. The Council of Agents
        // Lazy load classes if needed to avoid circular dep issues during distinct instantiation
        const logisticsAgent = new (require("./LogisticsAgent").LogisticsAgent)();
        const financialAgent = new (require("./FinancialAgent").FinancialAgent)();

        // 3. Parallel Analysis (Deep Intelligence)
        const [sourcingReport, creativeReport, logisticsReport, financialReport] = await Promise.all([
            this.sourcingAgent.analyzeSourcingHealth(merchantId, products),
            this.creativeAgent.analyzeBrandHealth(merchantId, products),
            logisticsAgent.analyzeFulfillmentHealth(merchantId, []), // TODO: Pass real Shopify orders or aggregates
            financialAgent.analyzeFinancialHealth(merchantId, account, customers)
        ]);

        // 4. Strategic Synthesis (The Director's Voice)
        let synthesis = `
        ## Director's Executive Summary
        
        Commander, your vessel is **${sourcingReport.status}**.
        
        **Greatest Strength**: ${financialReport.summary}
        **Greatest Risk**: ${sourcingReport.summary}
        `;

        if (this.model) {
            try {
                const prompt = `
                SYSTEM: You are the Aura Director. The Sovereign Commander.
                TASK: Synthesize these 4 Intelligence Reports into a Master Strategy.

                REPORTS:
                1. [SOURCING]: Status: ${sourcingReport.status}. ${sourcingReport.summary}
                2. [CREATIVE]: ${creativeReport.summary}
                3. [LOGISTICS]: ${logisticsReport.summary}
                4. [FINANCIAL]: ${financialReport.summary}

                OUTPUT FORMAT:
                Write a "Commander's Briefing" in Markdown.
                
                ## State of the Vessel: [One Word Status]

                ### 🛡️ Defense (Risk Analysis)
                [Succinct summary of Sourcing & Logistics risks]

                ### ⚔️ Offense (Growth Opportunities)
                [Succinct summary of Creative & Financial strengths]

                ### 👁️ The Director's Decree
                [One final, definitive order to the merchant. e.g. "We must purge the dead stock before we scale."]
                
                TONE: High-status, concise, slightly futuristic.
                `;

                const result = await this.model.generateContent(prompt);
                synthesis = result.response.text();
            } catch (e) {
                console.error("Director Synthesis Failed", e);
            }
        }

        return {
            type: "INSIGHT",
            sourcing: sourcingReport,
            creative: creativeReport,
            logistics: logisticsReport,
            financial: financialReport,
            synthesis: synthesis
        };
    }

    /**
     * The "Roadmap" Path: Simulates a new future.
     */
    private async generateRoadmapBlueprint(intent: string): Promise<any> {
        const sourcingPlan = await this.sourcingAgent.simulateSourcingStrategy(intent);
        const brandPlan = await this.creativeAgent.simulateBrandIdentity(intent);

        return {
            type: "ROADMAP",
            productName: "Signature Collection",
            suppliers: sourcingPlan.recommendedSuppliers,
            victoryVision: `[${brandPlan.vibe}] ${sourcingPlan.victoryVision}`,
            initialBudget: sourcingPlan.estimatedLaunchBudget,
            recoupDays: 14,
            brandIdentity: brandPlan
        };
    }

    /**
     * Central processing capability for all agent proposals.
     * Handles deduplication, synthesis, and execution.
     */
    public async process(proposals: DirectorProposal[], merchantId: string, merchantIntent: 'Growth' | 'Safety' | 'Efficiency' = 'Growth') {
        if (proposals.length === 0) return;

        // 1. Deduplication & Strategic Filtering
        const actionableProposals: DirectorProposal[] = [];

        for (const p of proposals) {
            // 1. STRATEGIC IMPACT (Efficiency Mode Hardening)
            // User Formula: StrategicImportance = Confidence * (RiskAmount / AverageOrderValue)
            // Proxy: Score = Confidence * log10(DailyRevenueLoss + 10)

            const confidence = p.metadata?.confidence || 0;
            const revenueRisk = Number(p.metadata?.dailyRevenueLoss) || 0;

            const impactFactor = Math.log10(revenueRisk + 10);
            const strategicScore = confidence * impactFactor;

            if (merchantIntent === 'Efficiency' && strategicScore < 110) {
                // CLEANUP: If we filter this out, we must delete the Shadow Draft PO to prevent duplicates later.
                if (p.metadata?.purchaseOrderId) {
                    await prisma.purchaseOrder.delete({ where: { id: p.metadata.purchaseOrderId } }).catch(() => { });
                }
                continue;
            }

            // FINANCIAL GUARDRAIL
            const stamp = p.metadata?.financialStamp;
            if (stamp) {
                // RULE 1: Deadwood is always ignored (Grade F)
                if (stamp.grade === 'F') {
                    // Cleanup
                    if (p.metadata?.purchaseOrderId) await prisma.purchaseOrder.delete({ where: { id: p.metadata.purchaseOrderId } }).catch(() => { });
                    continue;
                }

                // RULE 2: In Efficiency Mode, only Grade A is allowed (Strict allocation)
                if (merchantIntent === 'Efficiency' && stamp.grade !== 'A') {
                    // Cleanup
                    if (p.metadata?.purchaseOrderId) await prisma.purchaseOrder.delete({ where: { id: p.metadata.purchaseOrderId } }).catch(() => { });
                    continue;
                }
            }

            const isDuplicate = await this.checkDuplicate(p, merchantId);
            if (isDuplicate) {
                // CLEANUP: If duplicate, delete the new Shadow Draft.
                if (p.metadata?.purchaseOrderId) {
                    await prisma.purchaseOrder.delete({ where: { id: p.metadata.purchaseOrderId } }).catch(() => { });
                }
            } else {
                actionableProposals.push(p);
            }
        }

        if (actionableProposals.length === 0) return;

        // 2. Synthesis (Executive Briefing)
        let executiveBriefing: string | null = null;
        let briefingRevenueRisk = 0;

        // STATE CHECK: Briefing Ticket System
        const shouldBrief = await this.shouldTriggerBriefing(merchantId);

        // PRESSURE VALVE: Silent Risk Trigger
        const totalRevenueRisk = actionableProposals.reduce((sum, p) => sum + (Number(p.metadata?.dailyRevenueLoss) || 0), 0);
        const hasBulkPressure = totalRevenueRisk > 10000;

        // Filter for Escalated Items OR High Impact items if Bulk Pressure
        const escalatedProposals = actionableProposals.filter(p => {
            const isEscalation = p.reasoning.includes("ESCALATION") || p.priority === "High";
            return isEscalation || hasBulkPressure;
        });

        const hasEscalations = escalatedProposals.length > 0;

        // Trigger: (Ticket Available) AND (Escalations OR Pressure Valve)
        if (shouldBrief && (hasEscalations || hasBulkPressure)) {
            briefingRevenueRisk = totalRevenueRisk;
            executiveBriefing = await this.generateExecutiveBriefing(escalatedProposals, merchantIntent);
        }

        // 3. Execution (DB Writes)
        const createdPoIds: string[] = [];

        // Execute underlying actions to collect IDs AND Log Individual Actions (ALWAYS)
        for (const p of actionableProposals) {
            // DELEGATION: Sourcing Agent has already created the PO (Shadow Object).
            // We just need to link it.
            let purchaseOrderId: string | undefined = p.metadata?.purchaseOrderId;

            if (purchaseOrderId) createdPoIds.push(purchaseOrderId);

            // ALWAYS Log Individual Action
            await prisma.agentAuditLog.create({
                data: {
                    merchant_id: merchantId, // SCOPED
                    agent_type: p.sourceAgent as any,
                    action_taken: p.action,
                    product_id: p.productId, // RELATIONAL
                    reasoning_path: {
                        reasoning: p.reasoning,
                        priority: p.priority,
                        financial_grade: p.metadata?.financialStamp?.grade,
                        payback_period: p.metadata?.financialStamp?.daysToRecoup,
                        audited_quantity: p.metadata?.financialStamp?.newQuantity,
                        purchase_order_id: purchaseOrderId,
                        productId: p.productId,
                        related_products: [p.productId],
                        totalRevenueRisk: p.metadata?.dailyRevenueLoss || 0,
                        strategic_intent: merchantIntent,
                        ...p.metadata
                    } as any,
                    status: "PENDING"
                }
            });
        }

        // Log Briefing (Only if generated)
        if (executiveBriefing) {
            await prisma.agentAuditLog.create({
                data: {
                    merchant_id: merchantId, // SCOPED
                    agent_type: "DIRECTOR",
                    action_taken: "Executive Briefing",
                    reasoning_path: {
                        summary: executiveBriefing,
                        strategic_intent: merchantIntent,
                        logic: `Consolidated ${escalatedProposals.length} escalated items for executive review.`,
                        related_products: escalatedProposals.map(p => p.productId),
                        purchase_order_ids: createdPoIds,
                        totalRevenueRisk: briefingRevenueRisk
                    } as any,
                    status: "PENDING"
                }
            });
        }
    }

    /**
     * Checks if a similar proposal has been logged recently.
     */
    private async checkDuplicate(proposal: DirectorProposal, merchantId: string): Promise<boolean> {
        // Look back 12 hours
        const cutoff = new Date(Date.now() - 12 * 60 * 60 * 1000); // 12 hours

        const recentLogs = await prisma.agentAuditLog.findMany({
            where: {
                merchant_id: merchantId, // SCOPED
                agent_type: proposal.sourceAgent as any,
                action_taken: proposal.action,
                created_at: {
                    gte: cutoff
                }
            },
            take: 5,
            orderBy: { created_at: 'desc' }
        });

        // Deep check into reasoning_path for productId
        const isDuplicate = recentLogs.some((log: AgentAuditLog) => {
            const path = log.reasoning_path as Record<string, any>;
            return path?.productId === proposal.productId || path?.dataPacket?.product === proposal.productId;
        });

        return isDuplicate;
    }

    /**
     * Synthesizes multiple proposals into a high-level briefing.
     */
    private async generateExecutiveBriefing(proposals: DirectorProposal[], intent: string): Promise<string> {
        if (!this.model) return "High-level briefing unavailable (No LLM).";

        const ignoredProposals = proposals.filter(p => p.reasoning.includes("ESCALATION"));
        const ignoredValue = ignoredProposals.reduce((sum, p) => sum + (Number(p.metadata?.dailyRevenueLoss) || 0), 0);

        let context = proposals.map(p => {
            const stamp = p.metadata?.financialStamp;
            const roiTag = stamp ? `[Grade ${stamp.grade} | Payback: ${stamp.daysToRecoup} days]` : "";
            return `- [${p.priority}] ${p.sourceAgent}: ${p.action} ${roiTag}`;
        }).join("\n");

        if (ignoredProposals.length > 0) {
            context += `\n\nCRITICAL ESCALATIONS (IGNORED ITEMS): \n` +
                ignoredProposals.map(p => `!! ${p.productId} HAS BEEN IGNORED. RISK: $${p.metadata?.dailyRevenueLoss}`).join("\n");
        }

        const prompt = `
        SYSTEM: You are the Aura Director. STRATEGIC INTENT: ${intent.toUpperCase()}.
        
        TASK:
        The following items have been flagged for 12+ hours and represent a combined $${ignoredValue} loss if not authorized now.
        
        Review these proposals. Synthesize them into one "Obsidian Glass" style briefing.
        
        TONE: Sovereign, Elite Strategist, "Financial Architect".
        - Do not beg for action. State what you have decided or what the math dictates.
        - EXPLICITLY reference the "Days to Recoup" (Payback Period) as the justification.
        - Example: "I have approved a $7,500 investment in Quantum Crystals. Financial projections show a full capital recoup in 19 days. This is our most efficient use of cash this week."
        
        Keep it under 60 words.

        PROPOSALS:
        ${context}
        `;

        try {
            const result = await this.model.generateContent(prompt);
            return result.response.text();
        } catch (e) {
            console.error("Briefing Gen Failed", e);
            return "Multiple high-priority items require attention.";
        }
    }

    /**
     * Triggered when a PO is approved. Handshake with Creative Agent.
     */
    public async handlePOApproval(poId: string) {
        const po = await prisma.purchaseOrder.findUnique({
            where: { id: poId },
            include: { supplier: true, product: true }
        });

        if (!po || !po.product) return;

        // Trigger creative for the specific product linked to this PO
        const campaign = await this.creativeAgent.generateCampaign(po.product, po);

        if (campaign) {
            // Log the Creative Strategy (with Staging Logic)
            await prisma.agentAuditLog.create({
                data: {
                    merchant_id: po.merchant_id, // SCOPED from PO
                    agent_type: "CREATIVE",
                    action_taken: `Campaign Ready: ${campaign.type}`,
                    reasoning_path: {
                        visibility: campaign.status, // "LIVE" or "STAGED"
                        release_date: campaign.release_date,
                        content: campaign.content,
                        related_products: [po.product.id],
                        purchase_order_id: po.id
                    } as any,
                    status: "PENDING"
                }
            });
        }
    }

    /**
     * Checks if we are in a Briefing Window AND if a briefing hasn't been generated yet (for this merchant).
     * Windows: Morning (9-12), Evening (18-21).
     */
    private async shouldTriggerBriefing(merchantId: string): Promise<boolean> {
        const now = new Date();
        const hour = now.getHours();

        const isMorningWindow = hour >= 9 && hour < 12;
        const isEveningWindow = hour >= 18 && hour < 21;

        if (!isMorningWindow && !isEveningWindow) {
            return false;
        }

        // Define Start of Window
        const windowStart = new Date(now);
        windowStart.setMinutes(0, 0, 0);

        if (isMorningWindow) windowStart.setHours(9);
        else windowStart.setHours(18);

        // Check DB for existing briefing since window start FOR THIS MERCHANT
        const existingBriefing = await prisma.agentAuditLog.findFirst({
            where: {
                merchant_id: merchantId, // SCOPED
                agent_type: "DIRECTOR",
                action_taken: "Executive Briefing",
                created_at: {
                    gte: windowStart
                }
            }
        });

        return !existingBriefing;
    }
}
