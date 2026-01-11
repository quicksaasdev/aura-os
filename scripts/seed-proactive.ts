import 'dotenv/config';
import { prisma } from "../src/lib/db";

async function main() {
    console.log("Seeding Proactive Products...");

    const merchant = await prisma.merchant.findFirst();
    if (!merchant) {
        console.error("No merchant found. Run seed script first.");
        return;
    }

    // 1. Create Supplier
    let supplier = await prisma.supplier.findFirst({ where: { contact_email: "supply@cyberdyne.sys" } });

    if (!supplier) {
        supplier = await prisma.supplier.create({
            data: {
                name: "Cyberdyne Logistics",
                contact_email: "supply@cyberdyne.sys",
                lead_time_days: 7,
                min_order_quantity: 50,
                merchant_id: merchant.id
            }
        });
    }

    // 2. Clear existing logs for these specific SKUs to ensure fresh proactive logic
    // We'll use specific SKUs to track them
    const skus = ["PRO-HYPER-G", "PRO-CRYO-POD"];

    // Cleanup old products with these SKUs
    await prisma.product.deleteMany({
        where: { sku: { in: skus } }
    });

    console.log("Cleaned old test data.");

    // 3. Create Product 1: Hyper-G Drive (High Velocity, Short Lead Time, Buffer Breach)
    // Stock: 50, Velocity: 10/day -> 5 Days Left.
    // Lead Time: 3 Days. Buffer: 3 Days. Total Window Needed: 6 Days.
    // 5 < 6 -> TRIGGER.
    await prisma.product.create({
        data: {
            name: "Hyper-G Drive Core",
            sku: "PRO-HYPER-G",
            current_stock: 50,
            reorder_point: 100, // High enough to trigger scan
            unit_cost: 1500,
            retail_price: 3500,
            supplier_id: supplier.id,
            merchant_id: merchant.id
        }
    });

    // 4. Create Product 2: Cryo-Stasis Pod (Low Velocity, Massive Lead Time, Early Warning)
    // Stock: 32, Velocity: 1/day -> 32 Days Left.
    // Lead Time: 30 Days. Buffer: 3 Days. Total Window Needed: 33 Days.
    // 32 < 33 -> TRIGGER.

    let deepSpaceSupplier = await prisma.supplier.findFirst({ where: { contact_email: "slow@deepspace.net" } });

    if (!deepSpaceSupplier) {
        deepSpaceSupplier = await prisma.supplier.create({
            data: {
                name: "Deep Space Mining Corp",
                contact_email: "slow@deepspace.net",
                lead_time_days: 30, // 30 Days Lead Time
                min_order_quantity: 1,
                merchant_id: merchant.id
            }
        });
    }

    await prisma.product.create({
        data: {
            name: "Cryo-Stasis Pod",
            sku: "PRO-CRYO-POD",
            current_stock: 32,
            reorder_point: 100,
            unit_cost: 12000,
            retail_price: 25000,
            supplier_id: deepSpaceSupplier.id,
            merchant_id: merchant.id
        }
    });

    console.log("Seeding Complete. Two proactive candidates created.");
    console.log("1. Hyper-G Drive Core (Velocity Risk)");
    console.log("2. Cryo-Stasis Pod (Lead Time Risk)");
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
