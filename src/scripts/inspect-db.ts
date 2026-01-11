
import 'dotenv/config';
import { prisma } from '../lib/db';

async function main() {
    console.log("--- AURA OS DATABASE INSPECTION ---");

    const merchants = await prisma.merchant.findMany({ include: { financial_account: true } });
    console.log(`\n📦 MERCHANTS (${merchants.length})`);
    merchants.forEach(m => {
        console.log(`- [${m.id}] ${m.name} (${m.email})`);
        if (m.financial_account) {
            console.log(`  Balance: $${m.financial_account.balance.toFixed(2)} | Pending Refunds: $${m.financial_account.pending_refunds.toFixed(2)}`);
        } else {
            console.log(`  (PROVISIONAL: No Financial Account)`);
        }
    });

    const products = await prisma.product.findMany();
    console.log(`\n📦 PRODUCTS (${products.length})`);
    products.forEach(p => console.log(`- ${p.name} (Qty: ${p.current_stock}, SKU: ${p.sku})`));

    const suppliers = await prisma.supplier.findMany();
    console.log(`\n📦 SUPPLIERS (${suppliers.length})`);
    suppliers.forEach(s => console.log(`- ${s.name} (Lead: ${s.lead_time_days} days)`));

    const pos = await prisma.purchaseOrder.findMany({
        take: 5,
        orderBy: { created_at: 'desc' },
        include: { product: true }
    });
    console.log(`\n📦 RECENT POs (Top 5)`);
    pos.forEach(po => console.log(`- [${po.status}] ${po.quantity}x ${po.product?.name} ($${po.total_cost})`));

    const logs = await prisma.agentAuditLog.findMany({
        take: 5,
        orderBy: { created_at: 'desc' }
    });
    console.log(`\n📦 RECENT AUDIT LOGS (Top 5)`);
    logs.forEach(l => console.log(`- [${l.agent_type}] ${l.action_taken} (${l.status})`));

}

main().catch(console.error).finally(() => prisma.$disconnect());
