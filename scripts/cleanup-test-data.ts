import 'dotenv/config';
import { prisma } from "../src/lib/db";

async function main() {
    console.log("Cleaning up test data...");

    // 1. Delete the "Simulated Ignored Proposal" (The broken card)
    // Identified by action "Initiate Replenishment" and title "Initial Request" in reasoning
    const logs = await prisma.agentAuditLog.findMany({
        where: {
            action_taken: "Initiate Replenishment",
            status: "PENDING"
        }
    });

    for (const log of logs) {
        const path = log.reasoning_path as any;
        if (path.title === "Initial Request") {
            console.log(`Deleting log ${log.id}`);
            await prisma.agentAuditLog.delete({ where: { id: log.id } });
        }
    }

    // 2. Delete the "Test Product High Stakes" and its related logs/POs
    // This cleans up replace the "Briefing" the user saw with the "Real" state of the app
    // Wait, maybe the user LIKED seeing the briefing? 
    // The user complained "Why do i see all these?" - implying clutter.
    // I will only delete the BROKEN card. The Briefing card demonstrates the new feature.

    console.log("Cleanup complete.");
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
