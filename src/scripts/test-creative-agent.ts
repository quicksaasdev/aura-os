import fs from 'fs';
import path from 'path';

// Manual .env loading must happen before imports that use env vars
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
    console.log("Loading .env from", envPath);
    const envConfig = fs.readFileSync(envPath, 'utf-8');
    envConfig.split('\n').forEach(line => {
        const [key, value] = line.split('=');
        if (key && value && !process.env[key.trim()]) {
            process.env[key.trim()] = value.trim();
        }
    });
} else {
    console.warn("No .env file found at", envPath);
}

// Main function wrapping dynamic imports
async function main() {
    console.log("Starting Creative Agent Test...");

    // Dynamic imports to ensure env is loaded first
    // Note: We need to import the transpiled modules or use tsx handling.
    // Since we are running with tsx, these imports should work fine.

    // We import db first to initialize the client with the env vars we just set
    const { prisma } = await import("../lib/db");
    const { CreativeAgent } = await import("../agents/CreativeAgent");
    const { PurchaseOrderStatus } = await import("@prisma/client");

    // 1. Setup Data
    console.log("Setting up test data...");

    // Create or find a test product
    let product = await prisma.product.findFirst({
        where: { sku: "TEST-AURA-001" }
    });

    if (!product) {
        product = await prisma.product.create({
            data: {
                sku: "TEST-AURA-001",
                name: "Obsidian Void Mugs",
                current_stock: 5, // Testing 'Low Stock' scenario
                reorder_point: 20,
                unit_cost: 10.00,
                retail_price: 35.00
            }
        });
        console.log("Created test product:", product.id);
    } else {
        // Ensure stock is low for the test
        product = await prisma.product.update({
            where: { id: product.id },
            data: { current_stock: 5 }
        });
        console.log("Using existing product:", product.id);
    }

    // Agent Instance
    const agent = new CreativeAgent();

    // 2. Test Social Post (Low Stock Trigger)
    console.log("\n--- Testing 'Final Call' Social Post Generation ---");
    const socialAsset = await agent.generateCampaign(product);
    if (socialAsset) {
        console.log("[SUCCESS] Social Asset Created:");
        console.log(socialAsset.content);
        console.log("Saved ID:", socialAsset.id);
    } else {
        console.error("[FAIL] Social Asset generation returned null.");
    }

    // 3. Test TikTok Script
    console.log("\n--- Testing TikTok Script Generation ---");
    const scriptAsset = await agent.generateTikTokScript(product);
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
        status: PurchaseOrderStatus.SENT,
        id: "mock-po-id",
        supplier_id: "mock-supplier",
        total_cost: 100,
        vision_verified: true
    };

    const emailAsset = await agent.generateCampaign(product, mockPO);
    if (emailAsset) {
        console.log("[SUCCESS] Email Asset Created:");
        console.log(emailAsset.content);
        console.log("Saved ID:", emailAsset.id);
    } else {
        console.error("[FAIL] Email Asset generation returned null.");
    }

    console.log("\nTest Completed.");
    await prisma.$disconnect();
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    });
