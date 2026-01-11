import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'

const connectionString = `${process.env.DATABASE_URL}`
const pool = new Pool({ connectionString })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

async function main() {
    console.log('Start seeding ...')

    // 0. Cleanup
    await prisma.agentAuditLog.deleteMany({})
    await prisma.creativeAsset.deleteMany({})
    await prisma.purchaseOrder.deleteMany({})
    await prisma.product.deleteMany({})
    await prisma.supplier.deleteMany({})
    await prisma.financialAccount.deleteMany({})
    await prisma.merchant.deleteMany({})

    // 0.2 Create Merchant
    const merchant = await prisma.merchant.create({
        data: {
            email: 'sovereign@aura.os',
            vessel_source: 'SCRATCH',
            name: 'Aura Merchant'
        }
    })
    console.log(`Created merchant with id: ${merchant.id}`)

    // 0.5 Seed Financial Account (The Treasurer's Vault)
    await prisma.financialAccount.create({
        data: {
            balance: 150000.0, // Healthy starting balance
            fixed_overhead: 45000.0, // Monthly burn
            operational_reserve: 0.20, // 20% War Chest
            merchant_id: merchant.id
        }
    })
    console.log('💰 Financial Account seeded.')

    // 1. Create Supplier First
    const supplier = await prisma.supplier.create({
        data: {
            name: 'Galactic Supply Co.',
            contact_email: 'procurement@galacticsupply.com',
            lead_time_days: 7,
            min_order_quantity: 50,
            merchant_id: merchant.id
        }
    })
    console.log(`Created supplier with id: ${supplier.id}`)

    const productsData = [
        {
            sku: 'AURA-001',
            name: 'Quantum Data Crystal',
            current_stock: 5,
            reorder_point: 20,
            unit_cost: 150.00,
            retail_price: 350.00,
            sales_velocity: 2.0, // Sovereign Data
            supplier_id: supplier.id,
        },
        {
            sku: 'AURA-002',
            name: 'Neural Interface Headset',
            current_stock: 2,
            reorder_point: 15,
            unit_cost: 800.00,
            retail_price: 1500.00,
            sales_velocity: 1.5,
            supplier_id: supplier.id,
        },
    ]

    for (const p of productsData) {
        const product = await prisma.product.create({
            data: {
                ...p,
                merchant_id: merchant.id
            },
        })
        console.log(`Created product with id: ${product.id}`)
    }

    console.log('Seeding finished.')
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
