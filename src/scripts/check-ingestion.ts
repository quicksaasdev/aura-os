
import 'dotenv/config';
import { prisma } from '../lib/db';

async function main() {
    console.log("🔍 Checking Merchants (Memory Filter Mode)...");

    // Fetch ALL merchants (lightweight select)
    const merchants = await prisma.merchant.findMany({
        include: { products: true }
    });

    console.log(`Fetched ${merchants.length} total merchants.`);

    let matchFound = false;

    for (const m of merchants) {
        const domain = m.shopify_domain || "";
        const email = m.email || "";

        if (domain.includes("aura-96313") || email.includes("aura-96313")) {
            matchFound = true;
            console.log(`\n✅ MATCH FOUND: ${m.name} (ID: ${m.id})`);
            console.log(`   Domain: ${domain}`);
            console.log(`   Email: ${email}`);
            console.log(`   Products Count: ${m.products.length}`);

            if (m.products.length > 0) {
                console.log("   Listing Products:");
                m.products.forEach(p => console.log(`   - [${p.sku}] ${p.name} (Stock: ${p.current_stock}) | Vel: ${p.sales_velocity.toFixed(2)} | ROP: ${p.reorder_point}`));
            } else {
                console.log("   ⚠️ No products ingested for this merchant.");
            }
        }
    }

    if (!matchFound) {
        console.log("\n❌ No merchant found matching 'aura-96313' in memory check.");
        console.log("Debug List of Domains present:");
        merchants.forEach(m => console.log(`- ${m.shopify_domain || "No Domain"} (${m.email})`));
    }
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
