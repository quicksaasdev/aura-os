import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'

const connectionString = `${process.env.DATABASE_URL}`
const pool = new Pool({ connectionString })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

async function main() {
    console.log('🧹 Starting partial cleanup (Data Only)...')

    // Delete in order of dependencies (Child -> Parent)
    await prisma.agentAuditLog.deleteMany({})
    await prisma.creativeAsset.deleteMany({})
    await prisma.purchaseOrder.deleteMany({})
    await prisma.product.deleteMany({})
    await prisma.supplier.deleteMany({})
    await prisma.marketingEvent.deleteMany({}) // New model
    await prisma.customer.deleteMany({}) // New model

    // Accounts & Auth
    await prisma.financialAccount.deleteMany({})
    await prisma.authenticator.deleteMany({})
    await prisma.merchant.deleteMany({})

    console.log('✨ Database scrubbed clean.')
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
