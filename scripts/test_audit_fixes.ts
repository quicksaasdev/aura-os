import { SourcingAgent } from "../src/agents/SourcingAgent";

// Mock the dependencies to avoid DB calls
const mockCreateDraftOrder = async () => "DRAFT-PO-123";
const mockCheckExistingProposals = async () => ({ isEscalation: false, hoursPending: 0 });

// Override the methods on the prototype or instance
// using 'any' casting to bypass private/protected checks for testing
const agent = new SourcingAgent();
(agent as any).createDraftOrder = mockCreateDraftOrder;
(agent as any).checkExistingProposals = mockCheckExistingProposals;
(agent as any).getHistoricalContext = async () => "";

async function runTest() {
    console.log("--- STARTING AUDIT FIX VERIFICATION ---");

    // TEST CASE 1: High Velocity, Zero Stock
    // Scenario: Product sells 10 units/day. Lead time is 14 days. Buffer is 7 days.
    // Logic: Required = 10 * (14 + 7) = 210 units.
    // Stock = 0. Gap = 210.
    // OLD BROKEN LOGIC: Would return 50 (MOQ).
    const highVelocityProduct = {
        id: "test-prod-1",
        name: "High Velocity Item",
        current_stock: 0,
        reorder_point: 50,
        retail_price: 100,
        unit_cost: 50,
        supplier_id: "sup-1"
    };

    const supplier = {
        id: "sup-1",
        name: "Speedy Supply",
        lead_time_days: 14,
        min_order_quantity: 50,
        contact_email: "test@test.com",
        merchant_id: "merch-1",
        created_at: new Date(),
        updated_at: new Date()
    };

    const velocity = 10;
    const merchantId = "merch-1";

    console.log(`\nTest Case 1: Velocity=${velocity}, LeadTime=${supplier.lead_time_days}, Stock=${highVelocityProduct.current_stock}`);

    // @ts-ignore
    const proposal = await agent.analyzeInventory(highVelocityProduct, supplier, velocity, merchantId);

    console.log(`Result Order Quantity: ${proposal.orderQuantity}`);

    if (proposal.orderQuantity >= 210) {
        console.log("✅ PASS: Order Quantity is dynamic and covers lead time gap.");
    } else {
        console.error(`❌ FAIL: Order Quantity (${proposal.orderQuantity}) is too low. Expected ~210.`);
        process.exit(1);
    }

    // TEST CASE 2: Low Velocity (1/day), High Stock (100) -> No Order
    // Required = 1 * (14 + 7) = 21. Stock 100. Gap < 0.
    // Should be 0.
    const lowVelocityProduct = { ...highVelocityProduct, current_stock: 100 };
    const lowVelocity = 1;

    console.log(`\nTest Case 2: Velocity=${lowVelocity}, Stock=${lowVelocityProduct.current_stock}`);
    // @ts-ignore
    const proposalLow = await agent.analyzeInventory(lowVelocityProduct, supplier, lowVelocity, merchantId);
    console.log(`Result Order Quantity: ${proposalLow.orderQuantity}`);

    if (proposalLow.orderQuantity === 0) {
        console.log("✅ PASS: No order generated when stock is sufficient.");
    } else {
        console.error(`❌ FAIL: Generated order ${proposalLow.orderQuantity} when not needed.`);
    }

    console.log("\n--- VERIFICATION COMPLETE ---");
}

runTest().catch(console.error);
