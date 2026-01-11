import 'dotenv/config';
import { checkInventoryLevels } from "../src/services/inventory-service";
import { prisma } from "../src/lib/db";

async function main() {
    console.log("Running Inventory Check...");
    try {
        const merchant = await prisma.merchant.findFirst();
        if (!merchant) {
            console.error("No merchant found. Run seed script first.");
            return;
        }
        const logs = await checkInventoryLevels(merchant.id);
        console.log(`Processed ${logs.length} items.`);

        logs.forEach((item: any) => {
            console.log(`[${item.product.name}] Action: ${item.log.action_taken}`);
            console.log(`   Reasoning: ${item.reasoning.reasoning}`);
        });

    } catch (e) {
        console.error("Check failed:", e);
    }
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
