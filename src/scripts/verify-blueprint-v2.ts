
import "dotenv/config"; // Load env vars
import { DirectorAgent } from "../agents/DirectorAgent";
import { prisma } from "../lib/db";

async function verify() {
    console.log("--------------- VERIFYING BLUEPRINT v2 ---------------");

    // 1. Setup Mock Merchant
    const merchantId = "test-merchant-v2";

    // Create/Upsert Mock Data
    await prisma.merchant.upsert({
        where: { id: merchantId },
        create: { id: merchantId, email: "test@example.com", name: "Test Commander", vessel_source: "SHOPIFY" },
        update: {}
    });

    // Mock Product (High Cost, Low Stock -> Bad Sourcing Health)
    await prisma.product.upsert({
        where: { sku: "SKU-TEST-1" },
        create: {
            sku: "SKU-TEST-1", name: "Cyber-Sneaker", current_stock: 5, reorder_point: 10, unit_cost: 0, retail_price: 150, merchant_id: merchantId
        },
        update: { unit_cost: 0 } // Create "BLIND" risk (missing cost)
    });

    const director = new DirectorAgent();

    // 2. Test SCRATCH (Oracle) Path
    console.log("\n[TEST 1] ORACLE PATH (Scratch)...");
    const roadmap = await director.generateBlueprint("Urban Vertical Farming", "SCRATCH", merchantId);
    console.log("Roadmap Vibe:", roadmap.brandIdentity?.vibe);
    console.log("Roadmap JSON:", JSON.stringify(roadmap, null, 2));

    // 3. Test SHOPIFY (Insight) Path
    console.log("\n[TEST 2] INSIGHT PATH (Shopify)...");
    const insight = await director.generateBlueprint("N/A", "SHOPIFY", merchantId);
    console.log("Insight JSON:", JSON.stringify(insight, null, 2));

    console.log("\nSYNTHESIS:");
    console.log(insight.synthesis);

    console.log("\n------------------------------------------------------");
}

verify().catch(console.error);
