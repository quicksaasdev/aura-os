// Standalone verification for Director Service
// Embedding minimal Director Service to verify logic without DB/Imports for speed/stability in this environment

import { GoogleGenerativeAI } from "@google/generative-ai";

interface DirectorProposal {
    sourceAgent: "SOURCING" | "CREATIVE";
    productId: string;
    action: string;
    reasoning: string;
    priority: "High" | "Medium" | "Low";
    metadata?: any;
}

class DirectorServiceMock {
    private genAI: GoogleGenerativeAI | null = null;
    private model: any = null;
    public logs: any[] = []; // Mock DB logs
    public po: any[] = [];    // Mock DB POs

    constructor() {
        if (process.env.GEMINI_API_KEY) {
            this.genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
            this.model = this.genAI.getGenerativeModel({ model: "gemini-flash-latest" });
        }
    }

    public async process(proposals: DirectorProposal[]) {
        if (proposals.length === 0) return;

        console.log(`\n[Director] Processing ${proposals.length} proposals...`);

        // 1. Deduplication
        const actionableProposals: DirectorProposal[] = [];

        for (const p of proposals) {
            const isDuplicate = this.checkDuplicate(p);
            if (!isDuplicate) {
                actionableProposals.push(p);
            } else {
                console.log(`[Deduplication] Dropping duplicate proposal for product ${p.productId} ("${p.action}")`);
            }
        }

        if (actionableProposals.length === 0) {
            console.log("[Director] No new actionable proposals.");
            return;
        }

        // 2. Synthesis (Executive Briefing)
        let executiveBriefing: string | null = null;
        if (actionableProposals.length >= 2) {
            console.log("[Director] Synthesizing Executive Briefing...");
            executiveBriefing = await this.generateExecutiveBriefing(actionableProposals);
            console.log(`[Executive Briefing]:\n"${executiveBriefing}"`);
        }

        // 3. Execution (Mock DB Writes)
        if (executiveBriefing) {
            this.logs.push({
                type: "TRIAGE",
                action: "Executive Briefing",
                summary: executiveBriefing
            });
        }

        for (const p of actionableProposals) {
            let purchaseOrderId: string | undefined;

            // Mock Sourcing Logic
            if (p.sourceAgent === "SOURCING" && p.metadata?.orderQuantity > 0) {
                console.log(`[Action] Creating Mock PO for ${p.productId}: ${p.metadata.orderQuantity} units.`);
                purchaseOrderId = "mock-po-" + Math.random().toString(36).substring(7);
                this.po.push({ id: purchaseOrderId, productId: p.productId, status: "DRAFT" });
            }

            // Create Audit Log
            this.logs.push({
                type: p.sourceAgent,
                action: p.action,
                productId: p.productId,
                reasoning: p.reasoning
            });
            console.log(`[Log] Logged action for ${p.productId}: ${p.action}`);
        }
    }

    private checkDuplicate(proposal: DirectorProposal): boolean {
        // Mock lookback: Check if we just logged this in this session
        return this.logs.some(log =>
            log.type === proposal.sourceAgent &&
            log.action === proposal.action &&
            log.productId === proposal.productId
        );
    }

    private async generateExecutiveBriefing(proposals: DirectorProposal[]): Promise<string> {
        if (!this.model) return "High-level briefing unavailable (No LLM).";

        const context = proposals.map(p => `- [${p.priority}] ${p.action}: ${p.reasoning}`).join("\n");
        const prompt = `
        SYSTEM: You are the Aura Director. Review these proposals from your staff. 
        Synthesize them into one "Obsidian Glass" style briefing. 
        Focus on total revenue at risk and the single most important action for the Merchant today. 
        Keep it under 50 words. Tone: Elite Strategist. Cold, concise.

        PROPOSALS:
        ${context}
        `;

        try {
            const result = await this.model.generateContent(prompt);
            return result.response.text();
        } catch (e) {
            console.error("Briefing Gen Failed", e);
            return "Execution briefing failed.";
        }
    }
}

async function main() {
    // Manual Env Loading
    const fs = await import('fs');
    const path = await import('path');
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
        const envConfig = fs.readFileSync(envPath, 'utf-8');
        envConfig.split('\n').forEach(line => {
            const [key, value] = line.split('=');
            if (key && value && !process.env[key.trim()]) process.env[key.trim()] = value.trim();
        });
    }

    const director = new DirectorServiceMock();

    // Test Data
    const proposalA: DirectorProposal = {
        sourceAgent: "SOURCING",
        productId: "product-1",
        action: "Initiate Replenishment",
        reasoning: "Stock critical. $200/day risk.",
        priority: "High",
        metadata: { orderQuantity: 100 }
    };

    const proposalB: DirectorProposal = {
        sourceAgent: "SOURCING",
        productId: "product-2",
        action: "Locate Supplier",
        reasoning: "Stockout imminent. No supplier linked.",
        priority: "High",
        metadata: { orderQuantity: 0 }
    };

    // 1. Initial Processing (Should trigger Briefing)
    console.log("--- Test Run 1: Initial Processing ---");
    await director.process([proposalA, proposalB]);

    // 2. Duplicate Check (Should be ignored)
    console.log("\n--- Test Run 2: Duplicate Attempt ---");
    await director.process([proposalA]);

    // 3. New Unique Item (Should be processed individually, no briefing if single? Or briefing if implemented)
    // Implementation says briefing if >= 2.
    console.log("\n--- Test Run 3: New Single Item ---");
    const proposalC: DirectorProposal = {
        sourceAgent: "SOURCING",
        productId: "product-3",
        action: "Reorder",
        reasoning: "Low stock.",
        priority: "Medium",
        metadata: { orderQuantity: 50 }
    };
    await director.process([proposalC]);

}

main().catch(console.error);
