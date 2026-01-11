import 'dotenv/config';
import { prisma } from "../src/lib/db";

async function main() {
    const logs = await prisma.agentAuditLog.findMany({
        where: {
            action_taken: "Initiate Replenishment"
        }
    });

    console.log(`Found ${logs.length} logs with action 'Initiate Replenishment'.`);

    for (const log of logs) {
        console.log("------------------------------------------------");
        console.log(`ID: ${log.id}`);
        console.log(`Created: ${log.created_at}`);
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
