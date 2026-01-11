import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient({
    accelerateUrl: process.env.DATABASE_URL,
})

async function main() {
    const products = await prisma.product.findMany()
    console.log('--- Products in DB ---')
    console.table(products.map(p => ({ sku: p.sku, name: p.name, stock: p.current_stock })))
}

main()
    .then(async () => {
        await prisma.$disconnect()
    })
    .catch(async (e) => {
        console.error(e)
        await prisma.$disconnect()
    })
