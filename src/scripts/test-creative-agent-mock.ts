import { CreativeAgent } from "../agents/CreativeAgent";
import { PurchaseOrderStatus } from "@prisma/client";

// Mock DB Client
const mockDb = {
    creativeAsset: {
        create: async (args: any) => {
            console.log("Mock DB Create called with:", args);
            return {
                id: "mock-asset-id-" + Math.random().toString(36).substring(7),
                generated_at: new Date(),
                ...args.data
            };
        }
    }
};

async function main() {
    console.log("Starting Creative Agent MOCK Test...");

    // Mock Product Data
    const product = {
        id: "mock-product-id",
        sku: "TEST-AURA-002",
        name: "Obsidian Void Mugs (Mock)",
        current_stock: 5,
        reorder_point: 20,
        unit_cost: 10.00,
        retail_price: 35.00
    };

    // Agent Instance with Mock DB
    const agent = new CreativeAgent(mockDb);

    // 2. Test Social Post (Low Stock Trigger)
    console.log("\n--- Testing 'Final Call' Social Post Generation ---");
    const socialAsset = await agent.generateCampaign(product as any);
    if (socialAsset) {
        console.log("[SUCCESS] Social Asset Created:");
        console.log(socialAsset.content);
        console.log("Saved ID:", socialAsset.id);
    } else {
        console.error("[FAIL] Social Asset generation returned null.");
    }

    // 3. Test TikTok Script
    console.log("\n--- Testing TikTok Script Generation ---");
    const scriptAsset = await agent.generateTikTokScript(product as any);
    if (scriptAsset) {
        console.log("[SUCCESS] TikTok Script Created:");
        console.log(scriptAsset.content);
        console.log("Saved ID:", scriptAsset.id);
    } else {
        console.error("[FAIL] TikTok Script generation returned null.");
    }

    // 4. Test Email (PO Sent Trigger)
    console.log("\n--- Testing 'Coming Soon' Email Generation ---");
    const mockPO: any = {
        status: "SENT", // Using string literal or enum value
        id: "mock-po-id",
        supplier_id: "mock-supplier",
        total_cost: 100,
        vision_verified: true
    };

    const emailAsset = await agent.generateCampaign(product as any, mockPO);
    if (emailAsset) {
        console.log("[SUCCESS] Email Asset Created:");
        console.log(emailAsset.content);
        console.log("Saved ID:", emailAsset.id);
    } else {
        console.error("[FAIL] Email Asset generation returned null.");
    }

    console.log("\nMock Test Completed.");
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    });
