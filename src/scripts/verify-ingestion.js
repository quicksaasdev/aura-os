
// Mock Data simulating a Shopify Product with multiple variants
const mockShopifyProducts = [
    {
        id: 123,
        title: "T-Shirt",
        vendor: "Aura Merch",
        variants: [
            { id: 1, sku: "TEE-S", price: "20.00", inventory_quantity: 10 },
            { id: 2, sku: "TEE-M", price: "20.00", inventory_quantity: 15 }, // This one would be lost
            { id: 3, sku: "TEE-L", price: "20.00", inventory_quantity: 5 }   // This one would be lost
        ]
    }
];

// Current Logic Simulation
function simulateIngestion(products) {
    const ingested = [];
    for (const p of products) {
        // FLAW: Only taking [0]
        const variant = p.variants[0] || {};

        ingested.push({
            name: p.title,
            sku: variant.sku,
            current_stock: variant.inventory_quantity
        });
    }
    return ingested;
}

console.log("Input Variants:", mockShopifyProducts[0].variants.length);
console.log("Ingested Records:", simulateIngestion(mockShopifyProducts).length);
