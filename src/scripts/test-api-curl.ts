
import 'dotenv/config';
import { prisma } from '../lib/db';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

async function main() {
    const MERCHANT_ID = '6785c73c-7570-41c5-99be-49d1bb1733e8';

    const m = await prisma.merchant.findUnique({
        where: { id: MERCHANT_ID },
        select: { shopify_access_token: true, shopify_domain: true }
    });

    if (!m || !m.shopify_access_token) {
        console.log("No token found.");
        return;
    }

    const url = `https://${m.shopify_domain}/admin/api/2024-01/products.json?limit=1`;
    console.log(`Testing API: ${url}`);
    console.log(`Token Prefix: ${m.shopify_access_token.substring(0, 5)}...`);

    // Use CURL with a 10s max-time to avoid hanging forever
    const cmd = `curl -v -m 10 -H "X-Shopify-Access-Token: ${m.shopify_access_token}" "${url}"`;

    try {
        const { stdout, stderr } = await execAsync(cmd);
        console.log("\n--- STDOUT ---");
        console.log(stdout);
        console.log("\n--- STDERR ---");
        console.log(stderr);
    } catch (error: any) {
        console.error("CURL Failed:", error.message);
        if (error.stderr) console.error("STDERR:", error.stderr);
    }
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
