
import 'dotenv/config';
import { prisma } from '../lib/db';

async function main() {
    const MERCHANT_ID = '6785c73c-7570-41c5-99be-49d1bb1733e8';
    console.log(`🔍 Checking Logs for Merchant: ${MERCHANT_ID}`);

    const logs = await prisma.agentAuditLog.findMany({
        where: { merchant_id: MERCHANT_ID },
        orderBy: { created_at: 'desc' },
        take: 20
    });

    if (logs.length === 0) {
        console.log("❌ No audit logs found for this merchant.");
    } else {
        console.log(`Found ${logs.length} logs.`);
        logs.forEach(l => {
            console.log(`[${l.created_at.toISOString()}] ${l.agent_type} -> ${l.action_taken}`);
            console.log(`   Status: ${l.status}`);
            // console.log(`   Path: ${JSON.stringify(l.reasoning_path)}`);
        });
    }
}

main()
    .catch(e => console.error(e))
    .finally(async () => await prisma.$disconnect());
