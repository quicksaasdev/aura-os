import 'dotenv/config'
import { checkInventoryLevels } from '../src/services/inventory-service'
import { prisma } from '../src/lib/db'

async function main() {
    console.log('Testing Inventory Service...')
    try {
        const merchant = await prisma.merchant.findFirst();
        if (!merchant) {
            console.error("No merchant found. Run seed script first.");
            return;
        }
        const logs = await checkInventoryLevels(merchant.id)
        console.log('Result Logs:', JSON.stringify(logs, null, 2))
    } catch (e) {
        console.error('CRITICAL FAILURE:', e)
    }
}

main()
    .then(async () => {
        await prisma.$disconnect()
    })
    .catch(async (e) => {
        console.error(e)
        await prisma.$disconnect()
        process.exit(1)
    })
