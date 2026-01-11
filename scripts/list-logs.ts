import 'dotenv/config';
import { prisma } from "../src/lib/db";

async function main() {
    const logs = await prisma.agentAuditLog.findMany({
        orderBy: { created_at: 'desc' },
        take: 20
    });

    console.log("Found", logs.length, "logs.");

    for (const log of logs) {
        console.log("------------------------------------------------");
        console.log(`ID: ${log.id}`);
        console.log(`Type: ${log.agent_type}`);
        console.log(`Action: ${log.action_taken}`);
        console.log(`Created: ${log.created_at}`);
        console.log(`Status: ${log.status}`);
        console.log(`Reasoning Path:`, JSON.stringify(log.reasoning_path, null, 2));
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
