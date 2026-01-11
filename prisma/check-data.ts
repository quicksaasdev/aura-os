
import { prisma } from '../src/lib/db';

async function main() {
    console.log('Checking AgentAuditLog...');
    const logs = await prisma.agentAuditLog.findMany({
        select: { id: true, agent_type: true, action_taken: true }
    });
    console.log(`Total Logs: ${logs.length}`);
    console.table(logs);

    console.log('\nChecking Products...');
    const products = await prisma.product.findMany();
    console.log(`Total Products: ${products.length}`);
}

main()
    .catch(e => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
    });
