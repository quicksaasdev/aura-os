
import 'dotenv/config';
import { prisma } from '../lib/db';

async function main() {
    const MERCHANT_ID = '6785c73c-7570-41c5-99be-49d1bb1733e8';
    console.log(`🔍 Checking Credentials for: ${MERCHANT_ID}`);

    const m = await prisma.merchant.findUnique({
        where: { id: MERCHANT_ID },
        select: { shopify_access_token: true, shopify_domain: true }
    });

    if (!m) {
        console.log("❌ Merchant not found.");
        return;
    }

    console.log(`Domain: ${m.shopify_domain}`);
    const token = m.shopify_access_token;
    console.log(`Access Token Present: ${!!token}`);
    if (token) {
        console.log(`Token Length: ${token.length}`);
        console.log(`Token Prefix: ${token.substring(0, 5)}...`);
    }
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
