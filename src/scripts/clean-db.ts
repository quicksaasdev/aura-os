
import 'dotenv/config';
import { prisma } from '../lib/db';

async function main() {
    console.log("🧹 Cleaning Database (Keeping Tables)...");

    try {
        // Delete in order of dependency (Children first)

        console.log("... Deleting CreativeAssets");
        await prisma.creativeAsset.deleteMany({});

        console.log("... Deleting AgentAuditLogs");
        await prisma.agentAuditLog.deleteMany({});

        console.log("... Deleting PurchaseOrders");
        await prisma.purchaseOrder.deleteMany({});

        console.log("... Deleting Products");
        await prisma.product.deleteMany({});

        console.log("... Deleting Suppliers");
        await prisma.supplier.deleteMany({});

        console.log("... Deleting Authenticators");
        await prisma.authenticator.deleteMany({});

        console.log("... Deleting FinancialAccounts");
        await prisma.financialAccount.deleteMany({});

        console.log("... Deleting Merchants");
        await prisma.merchant.deleteMany({});

        console.log("✅ Database Cleaned Successfully.");
    } catch (error) {
        console.error("❌ Failed to clean database:", error);
    } finally {
        await prisma.$disconnect();
    }
}

main();
