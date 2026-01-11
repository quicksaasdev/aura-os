
import 'dotenv/config';
import { prisma } from '../lib/db';
import { VesselIngestor } from '../services/vessel-ingestor';

async function main() {
    // 1. Get Merchant (Find the one we just made)
    const merchants = await prisma.merchant.findMany({
        where: { NOT: { shopify_access_token: null } }
    });

    if (merchants.length === 0) {
        console.error("❌ No merchants found with tokens.");
        process.exit(1);
    }

    const merchant = merchants[0]; // Just take the first valid one
    const merchantId = merchant.id;
    console.log(`🚀 Triggering Manual Ingestion for: ${merchantId} `);

    if (!merchant || !merchant.shopify_access_token) {
        console.log("❌ Missing Merchant or Token.");
        return;
    }

    console.log(`Domain: ${merchant.shopify_domain} `);
    console.log("Starting Ingest...");

    try {
        const result = await VesselIngestor.ingestCatalog(merchantId, merchant.shopify_domain!, merchant.shopify_access_token);
        console.log("Ingest Result:", result);
    } catch (err) {
        console.error("Ingestion Failed:", err);
    }
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
