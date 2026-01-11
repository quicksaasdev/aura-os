
import dotenv from 'dotenv';
dotenv.config();

import { prisma } from '../lib/db';

async function main() {
    try {
        const products = await prisma.product.findMany();
        console.log(`Found ${products.length} products in the database.`);
        if (products.length > 0) {
            console.log("Sample Products:");
            products.slice(0, 5).forEach(p => {
                console.log(`- ${p.name} (SKU: ${p.sku}) [Stock: ${p.current_stock}]`);
            });
        } else {
            console.log("No products found. Ingestion likely failed or hasn't run.");
        }
    } catch (error) {
        console.error("Error querying database:", error);
    } finally {
        await prisma.$disconnect();
    }
}

main();
