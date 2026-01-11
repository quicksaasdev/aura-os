import 'dotenv/config';
import { prisma } from "../src/lib/db";

async function main() {
    console.log("Deleting remaining verification artifact...");

    const { count } = await prisma.agentAuditLog.deleteMany({
        where: {
            action_taken: "Initiate Replenishment"
        }
    });

    console.log(`Deleted ${count} artifact(s).`);
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
