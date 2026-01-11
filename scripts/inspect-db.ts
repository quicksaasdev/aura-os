import 'dotenv/config'
import { prisma } from '../src/lib/db'

async function main() {
    console.log('Inspecting AgentAuditLog...')
    const logs = await prisma.agentAuditLog.findMany({
        orderBy: { created_at: 'desc' },
        take: 10
    })
    console.log('Logs:', JSON.stringify(logs, null, 2))

    const pos = await prisma.purchaseOrder.findMany({})
    console.log('POs:', JSON.stringify(pos, null, 2))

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
