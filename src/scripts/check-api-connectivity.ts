
import 'dotenv/config';
import { prisma } from '../lib/db';
import { decrypt } from '../lib/security';

async function main() {
    const MERCHANT_ID = '6785c73c-7570-41c5-99be-49d1bb1733e8';
    console.log(`🔍 Final API Check for Merchant: ${MERCHANT_ID}`);

    const m = await prisma.merchant.findUnique({
        where: { id: MERCHANT_ID },
        select: { shopify_access_token: true, shopify_domain: true }
    });

    if (!m || !m.shopify_access_token) {
        console.log("❌ No token found in DB.");
        return;
    }

    console.log(`Domain: ${m.shopify_domain}`);

    // Decrypt if necessary. Usually tokens in DB are encrypted.
    let accessToken = m.shopify_access_token;
    try {
        // Simple heuristic: if it doesn't look like a raw shpua_ token, try decrypting
        if (!accessToken.startsWith('shpua_') && !accessToken.startsWith('shpat_')) {
            console.log("🔓 Decrypting Access Token...");
            accessToken = decrypt(accessToken);
        } else {
            console.log("ℹ️ Token appears to be unencrypted.");
        }
    } catch (e: any) {
        console.log("⚠️ Decryption failed (or token was already raw):", e.message);
    }

    const url = `https://${m.shopify_domain}/admin/api/2024-01/products.json?limit=1&fields=id,title`;
    console.log(`📡 Sending Request to: ${url}`);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000); // 10s timeout

    try {
        const start = Date.now();
        const res = await fetch(url, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'X-Shopify-Access-Token': accessToken
            },
            signal: controller.signal
        });
        clearTimeout(timeout);
        const duration = Date.now() - start;

        console.log(`\n✅ Response Received in ${duration}ms`);
        console.log(`Status: ${res.status} ${res.statusText}`);

        if (res.ok) {
            const data = await res.json();
            console.log("📦 Products Found:", data.products?.length);
            if (data.products?.length > 0) {
                console.log("First Product:", data.products[0].title);
            }
        } else {
            console.log("❌ API Error Body:", await res.text());
        }

    } catch (error: any) {
        clearTimeout(timeout);
        console.log("\n💥 Connection Failed:");
        if (error.name === 'AbortError') {
            console.log("   Reason: Timeout (10s) - Firewall/Network Block");
        } else {
            console.log(`   Reason: ${error.message}`);
            console.log(`   Internal Code: ${error.cause ? error.cause.code : 'UNKNOWN'}`);
        }
    }
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
