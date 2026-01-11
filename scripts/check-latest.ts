import 'dotenv/config';
import { prisma } from "../src/lib/db";

async function main() {
    const logs = await prisma.agentAuditLog.findMany({
        orderBy: { created_at: 'desc' },
        take: 2
    });

    for (const log of logs) {
        console.log(`[${log.agent_type}] ${log.action_taken}`);
        if (log.action_taken === "Executive Briefing") {
            const path = log.reasoning_path as any;
            console.log("Summary:", path.summary);
        }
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
