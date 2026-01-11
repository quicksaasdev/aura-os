
import { prisma } from './src/lib/db';

async function main() {
  console.log("Checking DB for aura-96313...");
  
  // 1. Find Merchant
  const merchants = await prisma.merchant.findMany({
    where: { 
        OR: [
            { shopify_domain: { contains: 'aura-96313' } },
            { email: { contains: 'aura-96313' } } // Fallback check
        ]
    },
    include: { products: true, suppliers: true }
  });

  if (merchants.length === 0) {
    console.log("❌ No merchant found with domain matching 'aura-96313'.");
    console.log("Listing all merchants:");
    const all = await prisma.merchant.findMany({ select: { id: true, name: true, shopify_domain: true, vessel_source: true } });
    console.table(all);
    return;
  }

  for (const m of merchants) {
      console.log(`\nFound Merchant: ${m.name} (${m.id})`);
      console.log(`Domain: ${m.shopify_domain}`);
      console.log(`Source: ${m.vessel_source}`);
      console.log(`Product Count: ${m.products.length}`);
      if (m.products.length > 0) {
          console.log("Sample Products:", m.products.slice(0, 3).map(p => p.name));
      } else {
          console.log("⚠️ No products found for this merchant.");
      }
  }
}

main()
  .catch(e => console.error(e))
  .finally(async () => await prisma.$disconnect());
