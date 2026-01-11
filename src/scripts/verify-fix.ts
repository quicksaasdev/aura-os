
import 'dotenv/config'; // Load env vars
import { initializeSovereignVessel } from '../app/actions/genesis';
import { SourcingAgent } from '../agents/SourcingAgent';
import { FinancialAgent } from '../agents/FinancialAgent';
import { DirectorAgent } from '../agents/DirectorAgent';
import { LogisticsAgent } from '../agents/LogisticsAgent';
import { prisma } from '../lib/db'; // Use shared client with adapter


async function main() {
    console.log("⚡️ STARTING VERIFICATION PROTOCOL ⚡️");

    // --- 1. ZOMBIE MERCHANT CHECK ---
    console.log("\n🔍 1. Testing Zombie Merchant Fix...");
    const intent = "Verification Store";
    const blueprint = {
        productName: "Quantum Widget",
        initialBudget: 5000,
        suppliers: [{ name: "Test Supply", leadTime: 10 }]
    };

    const genesis = await initializeSovereignVessel(intent, "Test Commander", blueprint);
    if (!genesis.success || !genesis.merchantId) {
        console.error("Genesis Error Details:", genesis.error);
        throw new Error("Genesis failed");
    }

    const merchant = await prisma.merchant.findUnique({
        where: { id: genesis.merchantId },
        include: { financial_account: true }
    });

    if (merchant?.financial_account === null) {
        console.log("✅ PASS: Merchant created WITHOUT Financial Account (Provisional State).");
    } else {
        console.error("❌ FAIL: Financial Account was created prematurely.");
    }

    if (!merchant) throw new Error("Merchant verify check failed: null");

    const blueprintLog = await prisma.agentAuditLog.findFirst({
        where: { merchant_id: merchant.id, action_taken: "GENESIS_BLUEPRINT" }
    });
    if (blueprintLog) {
        console.log("✅ PASS: Blueprint persisted in Audit Log.");
    } else {
        console.error("❌ FAIL: Blueprint Log missing.");
    }

    // --- 2. WEIGHTED CALIBRATION CHECK ---
    console.log("\n🔍 2. Testing Weighted Calibration...");

    // Create Testing Merchant First
    const testMerchant = await prisma.merchant.create({
        data: {
            email: `supply.test.${Date.now()}@test.com`,
            vessel_source: "SCRATCH"
        }
    });

    // Setup Supplier (Scoped)
    const supplier = await prisma.supplier.create({
        data: {
            name: "Calib Corp",
            contact_email: "test@calib.com",
            lead_time_days: 10,
            min_order_quantity: 10,
            merchant_id: testMerchant.id
        }
    });

    // Create Product for History
    const testProduct = await prisma.product.create({
        data: {
            merchant_id: testMerchant.id,
            name: "Test Product",
            sku: `TEST-SKU-${Date.now()}`,
            current_stock: 100,
            reorder_point: 10,
            unit_cost: 10,
            retail_price: 20,
            supplier_id: supplier.id,
            sales_velocity: 1
        }
    });

    // Create History
    // Old 1 (Historical)
    await prisma.purchaseOrder.create({
        data: {
            supplier_id: supplier.id, status: "RECEIVED", vision_verified: true, total_cost: 100,
            created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30), // 30 days ago
            verified_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10), // 10 days ago (Duration 20)
            merchant_id: testMerchant.id,
            product_id: testProduct.id,
            quantity: 10
        }
    });

    // Old 2 (Historical)
    await prisma.purchaseOrder.create({
        data: {
            supplier_id: supplier.id, status: "RECEIVED", vision_verified: true, total_cost: 100,
            created_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30), // 30 days ago
            verified_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10), // 10 days ago (Duration 20)
            merchant_id: testMerchant.id,
            product_id: testProduct.id,
            quantity: 10
        }
    });

    // Latest (Most Recent - The Spike)
    const latestCreated = new Date(Date.now() - 1000 * 60 * 60 * 24 * 5); // 5 days ago
    await prisma.purchaseOrder.create({
        data: {
            supplier_id: supplier.id, status: "RECEIVED", vision_verified: true, total_cost: 100,
            created_at: latestCreated,
            verified_at: new Date(Date.now() - 1000 * 60 * 60 * 24 * 0), // Today. (Duration 5).
            // WAIT. If I want Duration 20, Created needs to be 20 days ago.
            // But if it's 20 days ago, it will be older than the one created 5 days ago.
            // TO TEST WEIGHTING: we need DIFFERENT durations.

            // Let's make History SLOW (20 days).
            // Let's make Latest FAST (5 days).
            // Expect Avg closer to 5.

            // RE-DO:
            // History 1: Created -60, Verified -40 (Duration 20)
            // History 2: Created -50, Verified -30 (Duration 20)
            // Latest: Created -10, Verified -5 (Duration 5)

            // Avg History: 20.
            // Latest: 5.
            // Weighted: (20 * 0.5) + (5 * 0.5) = 10 + 2.5 = 12.5 -> 13.

            merchant_id: testMerchant.id,
            product_id: testProduct.id,
            quantity: 10
        }
    });

    // Expect 13.

    const sourcingAgent = new SourcingAgent();
    await sourcingAgent.calibrateSupplier(supplier.id, testMerchant.id);

    const updatedSupplier = await prisma.supplier.findUnique({ where: { id: supplier.id } });
    if (updatedSupplier?.lead_time_days === 13) {
        console.log("✅ PASS: Weighted Calibration correct (13 days).");
    } else {
        console.error(`❌ FAIL: Calibration result ${updatedSupplier?.lead_time_days} (Expected 13).`);
    }

    // --- 3. BAIT & SWITCH CHECK ---
    console.log("\n🔍 3. Testing Bait & Switch (Financial Audit)...");

    // Create Funded Merchant
    const fundedMerchant = await prisma.merchant.create({
        data: {
            email: `funded.${Date.now()}@test.com`,
            financial_account: {
                create: { balance: 600, fixed_overhead: 0, operational_reserve: 0 } // Balance 600
            }
        }
    });

    // Create Product
    const product = await prisma.product.create({
        data: {
            sku: `BAIT-${Date.now()}`, name: "Bait Item", current_stock: 0, reorder_point: 10, unit_cost: 100, retail_price: 200, sales_velocity: 1
        }
    });

    // Create Draft PO (Quantity 10 -> $1000). Exceeds Balance $600.
    const draftPO = await prisma.purchaseOrder.create({
        data: {
            supplier_id: supplier.id,
            product_id: product.id,
            status: "DRAFT",
            total_cost: 1000,
            quantity: 10,
            merchant_id: fundedMerchant.id,
            vision_verified: false
        }
    });

    // Audit
    const financialAgent = new FinancialAgent();
    const proposal = {
        productId: product.id,
        orderQuantity: 10,
        unitCost: 100,
        purchaseOrderId: draftPO.id,
        // ... stubs
        title: "Test", action: "Test", reasoning: "Test", confidence: 100, riskScore: "Low" as const, dailyRevenueLoss: 0
    };

    const stamp = await financialAgent.audit(proposal, fundedMerchant.id);
    console.log(`[Audit] Grade: ${stamp.grade}, Approved Qty: ${stamp.newQuantity}, Logic: ${stamp.reasoning}`);

    // Verify DB
    const finalPO = await prisma.purchaseOrder.findUnique({ where: { id: draftPO.id } });
    if (finalPO?.quantity === 6) { // 600 / 100 = 6
        console.log("✅ PASS: PO Database Record updated to 6 units (Safe-to-Spend).");
    } else {
        console.error(`❌ FAIL: PO Quantity is ${finalPO?.quantity} (Expected 6).`);
    }

    // --- 4. DISPUTE EMAIL CHECK ---
    console.log("\n🔍 4. Testing Dispute Automation...");
    const logisticsAgent = new LogisticsAgent();
    const mockEvidence = { observedQuantity: 4, discrepancyFound: true, confidence: 100, reasoning: "Counted 4" };
    // Re-use finalPO (Quantity 6). Received 4. Missing 2.
    // Need to link product and supplier to PO for logic to work
    // finalPO only has IDs.
    await prisma.purchaseOrder.update({
        where: { id: finalPO?.id },
        data: { supplier_id: supplier.id, product_id: product.id }
    });

    // We pass the Full PO object typically, let's fetch it fully
    const fullPO = await prisma.purchaseOrder.findUnique({
        where: { id: finalPO?.id },
        include: { product: true, supplier: true }
    });

    // We need to simulate the verifyShipment logic manually calling handleDiscrepancy (private)?
    // Wait, handleDiscrepancy is private.
    // I should call `verifyShipment` with a mock image if possible, OR I can just inspect code.
    // But I can't mock the LLM easily here.
    // I made `handleDiscrepancy` private.
    // I can make it public for testing or use `(logisticsAgent as any).handleDiscrepancy`.
    await (logisticsAgent as any).handleDiscrepancy(fullPO, 2, mockEvidence);

    // Check Audit Log
    const disputeLog = await prisma.agentAuditLog.findFirst({
        where: { action_taken: "Dispute Sent", agent_type: "LOGISTICS" },
        orderBy: { created_at: "desc" }
    });

    if (disputeLog) {
        console.log("✅ PASS: Dispute Sent logged.");
        const path = disputeLog.reasoning_path as any;
        if (path.email_status === "SENT") {
            console.log("✅ PASS: Email Status is SENT.");
        }
    } else {
        console.error("❌ FAIL: Dispute Log not found.");
    }

    // Check Refund Ledger
    const account = await prisma.financialAccount.findUnique({ where: { merchant_id: fundedMerchant.id } });
    // Cost $100. Missing 2. Refund +200.
    if (account?.pending_refunds === 200) {
        console.log("✅ PASS: Pending Refund Ledger updated (+200).");
    } else {
        console.error(`❌ FAIL: Refund Ledger is ${account?.pending_refunds} (Expected 200).`);
    }

    // --- 5. LOGIC HARDENING CHECK (THE "STILL BROKEN" LIST) ---
    console.log("\n🔍 5. Testing Logic Hardening (Stockout Math & Ghost POs)...");

    // FIX 1: STOCKOUT MATH
    // Scenario: High Velocity (10/day), Lead Time (10 days), Stock (0).
    // Required: 10 * (10 + 7 Buffer) = 170.
    // Gap: 170.
    // Old Logic would order MOQ (10). New Logic should order 170.
    const fastProduct = await prisma.product.create({
        data: {
            merchant_id: testMerchant.id,
            name: "Rocket Fuel",
            sku: `FAST-${Date.now()}`,
            current_stock: 0,
            reorder_point: 50,
            unit_cost: 10,
            retail_price: 20,
            supplier_id: supplier.id,
            sales_velocity: 10 // HIGH VELOCITY
        }
    });

    const fastProposal = await sourcingAgent.analyzeInventory(fastProduct, supplier, 10, testMerchant.id);
    const fastPOId = fastProposal.purchaseOrderId;
    if (fastPOId) {
        const po = await prisma.purchaseOrder.findUnique({ where: { id: fastPOId } });
        // Expected: 170 (or mostly 170). Supplier Lead Time is 10. Buffer 7. Total 17. 17 * 10 = 170.
        // Current Stock 0.
        // Order Qty should be 170.
        if (po?.quantity && po.quantity >= 170) {
            console.log(`✅ PASS: Stockout Math Correct. Ordered ${po.quantity} units (Velocity Based).`);
        } else {
            console.error(`❌ FAIL: Stockout Math Failed. Ordered ${po?.quantity} units (Expected ~170).`);
        }
    } else {
        console.error("❌ FAIL: No PO created for Rocket Fuel.");
    }

    // SIMULATE DIRECTOR PROCESSING (To create the Log)
    console.log("...Simulating Director Processing...");
    const director = new DirectorAgent();
    // Transform SourcingProposal to DirectorProposal
    // DirectorExpects: sourceAgent: "SOURCING" | "CREATIVE"; productId: string; action: string; reasoning: string; priority: "High" | "Medium" | "Low"; metadata?: any;

    // We need to cast or map it. SourcingProposal has similar fields.
    const directorProposal = {
        sourceAgent: "SOURCING",
        productId: fastProduct.id,
        action: fastProposal.action,
        reasoning: fastProposal.reasoning,
        priority: fastProposal.riskScore,
        metadata: { ...fastProposal, purchaseOrderId: fastPOId }
    };

    // @ts-ignore
    await director.process([directorProposal], testMerchant.id, 'Growth');


    // FIX 3: GHOST PO SCHEMA
    // Verify that the Audit Log for the above action has product_id populated.
    const ghostLog = await prisma.agentAuditLog.findFirst({
        where: {
            agent_type: "SOURCING",
            reasoning_path: {
                path: ['productId'],
                equals: fastProduct.id
            } as any
            // Note: In real query we used product_id, but let's check if we CAN query by the new column
        },
        orderBy: { created_at: 'desc' }
    });

    // Actually, let's query BY the new column to prove it works
    const relationalLog = await prisma.agentAuditLog.findFirst({
        where: {
            product_id: fastProduct.id,
            agent_type: "SOURCING"
        }
    });

    if (relationalLog) {
        console.log("✅ PASS: Ghost PO Schema Fix verified. AgentAuditLog has 'product_id'.");
    } else {
        console.error("❌ FAIL: AgentAuditLog missing 'product_id' for Sourcing Action.");
    }

    console.log("\n⚡️ VERIFICATION COMPLETE ⚡️");
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
