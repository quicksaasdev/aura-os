import 'dotenv/config';
import { prisma } from "../src/lib/db";

async function main() {
    console.log("Cleaning up all Executive Briefings...");

    // Delete all logs where action_taken is "Executive Briefing"
    const { count } = await prisma.agentAuditLog.deleteMany({
        where: {
            action_taken: "Executive Briefing"
        }
    });

    console.log(`Deleted ${count} Executive Briefing logs.`);
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
