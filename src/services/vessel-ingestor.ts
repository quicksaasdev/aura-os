import { prisma } from "@/lib/db";
import {
    fetchShopInfo,
    fetchProducts,
    fetchOrders,
    fetchCustomers,
    fetchShopifyPayments,
    fetchMarketingEvents
} from "@/lib/shopify-oauth";
import { decrypt } from "@/lib/security";

/**
 * The "Deep Ingest" Engine.
 * Responsible for synchronizing the *entire* relevant reality of a Merchant into Aura OS.
 * Runs asynchronously to avoid timeouts.
 */
export class VesselIngestor {

    /**
     * Triggers the full catalog ingestion.
     * This method is designed to be "fire and forget" or awaited by a background worker.
     */
    static async ingestCatalog(merchantId: string, shopDomain: string, encryptedAccessToken: string) {
        console.log(`[VESSEL INGEST] 🚀 Starting Deep Ingest for ${merchantId} (${shopDomain})`);
        const startTime = Date.now();

        try {
            // 1. Decrypt Token
            let accessToken = encryptedAccessToken;
            if (!accessToken.includes(':') || accessToken.startsWith('shpat_')) {
                // Already raw
            } else {
                try { accessToken = decrypt(accessToken); } catch (e) { console.warn("Decryption failed, using raw"); }
            }

            // 2. Ingest Shop Settings (Timezone, Currency)
            console.log(`[VESSEL INGEST] Step 1: Shop Settings...`);
            const shopData = await fetchShopInfo(shopDomain, accessToken);
            const shop = shopData.shop;
            // Update Merchant if needed (omitted for now, we rely on defaults or explicit updates)

            // 3. Ingest Products (FULL)
            console.log(`[VESSEL INGEST] Step 2: Products...`);
            const { products } = await fetchProducts(shopDomain, accessToken);
            console.log(`[VESSEL INGEST] Found ${products.length} products.`);

            // Upsert Suppliers & Products
            const vendorMap = new Map<string, string>();
            let missingCostCount = 0;

            for (const p of products) {
                const vendorName = p.vendor || "Unknown Vendor";
                let supplierId = vendorMap.get(vendorName);

                // Dedup Suppliers
                if (!supplierId) {
                    const existing = await prisma.supplier.findFirst({ where: { merchant_id: merchantId, name: vendorName } });
                    if (existing) {
                        supplierId = existing.id;
                    } else {
                        const newSupplier = await prisma.supplier.create({
                            data: {
                                name: vendorName,
                                contact_email: "pending@example.com",
                                lead_time_days: 14,
                                min_order_quantity: 10,
                                merchant_id: merchantId
                            }
                        });
                        supplierId = newSupplier.id;
                    }
                    vendorMap.set(vendorName, supplierId);
                }

                // Calculate Cost & Velocity (Preliminary)
                const variant = p.variants[0]; // Hero variant
                const cost = variant.inventory_item_id ? 0 : 0; // TODO: Fetch InventoryItem for True Cost. Assuming 0 for now if not in payload.
                // Note: Shopify Product JSON often DOES NOT have unit_cost. It requires InventoryItem API. 
                // For MVP, we use 'price' * 0.4 as fallback or 0.
                if (!cost || cost === 0) missingCostCount++;

                const existingProduct = await prisma.product.findUnique({ where: { sku: variant.sku || `gen-${p.id}` } });

                if (!existingProduct) {
                    await prisma.product.create({
                        data: {
                            name: p.title,
                            sku: variant.sku || `gen-${p.id}`,
                            current_stock: variant.inventory_quantity || 0,
                            reorder_point: 10,
                            unit_cost: cost,
                            retail_price: parseFloat(variant.price),
                            supplier_id: supplierId,
                            merchant_id: merchantId,
                            sales_velocity: 0 // Will update in Order loop
                        }
                    });
                }
                // TODO: Update stock if exists
            }

            // 4. Ingest Orders (SMART HISTORY - 365 Days)
            console.log(`[VESSEL INGEST] Step 3: Orders (Last 365 Days)...`);
            const { orders } = await fetchOrders(shopDomain, accessToken);
            console.log(`[VESSEL INGEST] Found ${orders.length} orders.`);

            // Calculate Velocity
            const velocityMap = new Map<string, number>(); // SKU -> Qty sold
            let totalRevenue = 0;

            for (const order of orders) {
                if (order.financial_status === 'paid') {
                    totalRevenue += parseFloat(order.total_price);
                }
                // 30-day velocity window check
                const isRecent = new Date(order.created_at) > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

                for (const item of order.line_items) {
                    if (isRecent) {
                        const sku = item.sku || `gen-${item.product_id}`; // Fallback if needed, relies on product sync consistency
                        const qty = item.quantity || 0;
                        velocityMap.set(sku, (velocityMap.get(sku) || 0) + qty);
                    }
                }
            }

            // Update Velocity in DB
            for (const [sku, qty] of velocityMap.entries()) {
                // Try finding by SKU
                // Note: This is an approximation. Ideally we map by Shopify Product ID. 
                // But our schema uses SKU as unique.
                try {
                    await prisma.product.update({
                        where: { sku: sku },
                        data: { sales_velocity: qty / 30 } // Daily burn rate
                    });
                } catch (e) {
                    // SKU mismatch or product not synced
                }
            }

            // 5. Ingest Customers (FULL)
            console.log(`[VESSEL INGEST] Step 4: Customers...`);
            const { customers } = await fetchCustomers(shopDomain, accessToken);
            console.log(`[VESSEL INGEST] Found ${customers.length} customers.`);

            for (const c of customers) {
                if (!c.email) continue;
                await prisma.customer.upsert({
                    where: { merchant_id_shopify_id: { merchant_id: merchantId, shopify_id: String(c.id) } },
                    create: {
                        merchant_id: merchantId,
                        shopify_id: String(c.id),
                        email: c.email,
                        first_name: c.first_name,
                        last_name: c.last_name,
                        orders_count: c.orders_count || 0,
                        total_spent: parseFloat(c.total_spent || '0'),
                        currency: c.currency || 'USD'
                    },
                    update: {
                        orders_count: c.orders_count,
                        total_spent: parseFloat(c.total_spent || '0'),
                        last_seen: new Date()
                    }
                });
            }

            // 6. Ingest Financials (Shopify Payments)
            console.log(`[VESSEL INGEST] Step 5: Payments...`);
            const paymentsData = await fetchShopifyPayments(shopDomain, accessToken);
            if (paymentsData) {
                // Upsert Financial Account
                const balance = parseFloat(paymentsData.balance?.amount || '0');
                await prisma.financialAccount.upsert({
                    where: { merchant_id: merchantId },
                    create: {
                        merchant_id: merchantId,
                        balance: balance,
                        fixed_overhead: 0,
                        operational_reserve: balance * 0.1, // Heuristic: 10% reserve
                    },
                    update: {
                        balance: balance,
                        updated_at: new Date()
                    }
                });
            }

            // 7. Ingest Marketing (Last 365 Days)
            console.log(`[VESSEL INGEST] Step 6: Marketing Events...`);
            const marketingEvents = await fetchMarketingEvents(shopDomain, accessToken);
            console.log(`[VESSEL INGEST] Found ${marketingEvents.length} marketing events.`);

            // Clear old events to avoid dups without unique ID complexity or just append simple ones
            // For now, let's just create them. A robust solution uses upsert based on Shopify ID.
            // Since we added `model MarketingEvent` but didn't put a unique constraint on shopify_id, we might accept dups or delete all for merchant first.
            // Let's delete all for cleanliness in this "Snapshot" approach.
            await prisma.marketingEvent.deleteMany({ where: { merchant_id: merchantId } });

            for (const evt of marketingEvents) {
                await prisma.marketingEvent.create({
                    data: {
                        merchant_id: merchantId,
                        campaign: evt.marketingActivity?.title || "Untitled Campaign",
                        platform: "SHOPIFY_MARKETING", // Generic bucket for now
                        spend: parseFloat(evt.budget?.amount || '0'),
                        impressions: 0, // Not always avail in basic query
                        clicks: 0,
                        date: new Date(evt.startedAt || Date.now())
                    }
                });
            }

            const duration = ((Date.now() - startTime) / 1000).toFixed(1);
            console.log(`[VESSEL INGEST] ✅ COMPLETE in ${duration}s. Missing Costs: ${missingCostCount}`);

            // TODO: Return warnings/stats if awaited? 
            // Only useful if we store "IngestionStatus" in DB for polling.

        } catch (error) {
            console.error(`[VESSEL INGEST] ❌ CRITICAL FAILURE:`, error);
            // TODO: Write to System Log
        }
    }
}
