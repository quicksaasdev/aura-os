import 'dotenv/config';
import { prisma } from "../src/lib/db";
import { SourcingAgent } from "../src/agents/SourcingAgent";
import { DirectorAgent } from "../src/agents/DirectorAgent";

async function main() {
    console.log("Starting Verification...");

    // 0. Get Merchant
    const merchant = await prisma.merchant.findFirst();
    if (!merchant) throw new Error("No merchant found");

    // 1. Setup Data
    console.log("Seeding test data...");
    const supplier = await prisma.supplier.create({
        data: {
            name: "Test Supplier",
            contact_email: "test@test.com",
            lead_time_days: 10,
            min_order_quantity: 100,
            merchant_id: merchant.id
        }
    });

    // Use high velocity to ensure high revenue loss -> trigger briefing
    const velocity = 1000; // $20 * 1000 = $20,000 daily risk

    const product = await prisma.product.create({
        data: {
            sku: "TEST-SKU-" + Date.now(),
            name: "Test Product High Stakes",
            current_stock: 50,
            reorder_point: 100,
            unit_cost: 10,
            retail_price: 20,
            supplier_id: supplier.id,
            merchant_id: merchant.id
        }
    });

    // 2. Simulate Old Proposal (Ignored)
    console.log("Simulating ignored proposal (>12h old)...");
    await prisma.agentAuditLog.create({
        data: {
            agent_type: "SOURCING",
            action_taken: "Initiate Replenishment",
            reasoning_path: {
                productId: product.id,
                title: "Initial Request"
            },
            status: "PENDING",
            created_at: new Date(Date.now() - 13 * 60 * 60 * 1000) // 13 hours ago
        }
    });

    // 3. Test Sourcing Agent Escalation
    console.log("Testing Sourcing Agent Escalation...");
    const sourcingAgent = new SourcingAgent();
    // @ts-ignore
    const proposal = await sourcingAgent.analyzeInventory(product, supplier, velocity, merchant.id);

    console.log("Sourcing Proposal Risk Score:", proposal.riskScore);
    console.log("Sourcing Proposal Reasoning:", proposal.reasoning);

    if (proposal.riskScore !== "High") {
        console.error("FAIL: Sourcing Agent did not escalate risk score.");
    } else {
        console.log("PASS: Risk Score Escalated.");
    }

    // 4. Test Director Agent Briefing
    console.log("Testing Director Agent Briefing...");
    const directorAgent = new DirectorAgent();

    // Transform to DirectorProposal
    const directorProposal = {
        sourceAgent: "SOURCING" as const,
        productId: product.id,
        action: proposal.action,
        reasoning: proposal.reasoning,
        priority: proposal.riskScore,
        metadata: {
            dailyRevenueLoss: proposal.dailyRevenueLoss,
            orderQuantity: proposal.orderQuantity,
            confidence: proposal.confidence
        }
    };

    await directorAgent.process([directorProposal], 'Growth');

    // Check for Briefing Log
    const briefingLog = await prisma.agentAuditLog.findFirst({
        where: {
            agent_type: "DIRECTOR",
            action_taken: "Executive Briefing",
            created_at: { gt: new Date(Date.now() - 10000) } // Just now
        }
    });

    if (briefingLog) {
        console.log("PASS: Executive Briefing generated.");
        console.log("Briefing Summary:", (briefingLog.reasoning_path as any).summary);
    } else {
        console.error("FAIL: No Executive Briefing generated.");
    }

    // Cleanup
    // console.log("Cleaning up...");
    // await prisma.product.delete({ where: { id: product.id } });
    // await prisma.supplier.delete({ where: { id: supplier.id } });
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
