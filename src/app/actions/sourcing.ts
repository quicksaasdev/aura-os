"use server";

import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { DirectorAgent } from "@/agents/DirectorAgent";

export async function approvePurchaseOrder(poId: string) {
    if (!poId) throw new Error("No PO ID provided");

    // 1. Update Status
    // 1. Update Status
    let po;
    try {
        po = await prisma.purchaseOrder.update({
            where: { id: poId },
            data: {
                status: "SENT"
            },
            include: { supplier: true }
        });
    } catch (error: any) {
        if (error.code === 'P2025') {
            console.warn(`[Server Action] Blocked attempt to approve deleted PO ${poId}.`);
            revalidatePath("/");
            return { success: false, error: "This proposal was auto-rejected by the Director Agent." };
        }
        throw error;
    }

    console.log(`[Server Action] PO ${poId} approved. Sent to ${po.supplier.name} (${po.supplier.contact_email})`);

    // 2. Mock Email Trigger (Optional but requested)
    // await sendEmail(po.supplier.contact_email, ...);

    // 3. Director Handshake (Creative Generation)
    // We instantiate here or use a singleton. For now, new instance.
    const director = new DirectorAgent();
    // Fire and forget, or await? Await ensures it happens before UI update.
    await director.handlePOApproval(poId);

    revalidatePath("/");
    return { success: true, status: "SENT" };
}

export async function denyPurchaseOrder(poId: string) {
    if (!poId) throw new Error("No PO ID provided");

    // 1. Find Associated Log (Shadow Object Cleanup)
    // We need to remove the "Feed Item" so the Agent can re-propose it freely next cycle.
    // Finding log by PO ID in JSON path is tricky in standard Prism without raw query or enabled filters.
    // But we know 'purchase_order_id' is stored in reasoning_path.
    // Optimization: Search for logs created recently? Or just scan.
    // Ideally schema would have relation. For now, we fetch 'PENDING' logs.
    const logs = await prisma.agentAuditLog.findMany({
        where: { agent_type: "SOURCING" },
        orderBy: { created_at: "desc" },
        take: 50
    });

    const logToDelete = logs.find((l: any) => {
        const path = l.reasoning_path as any;
        return path?.purchase_order_id === poId;
    });

    // 2. Delete Draft PO (Clear the Gate)
    await prisma.purchaseOrder.delete({
        where: { id: poId }
    });

    // 3. Delete Log (Clear the Feed)
    if (logToDelete) {
        await prisma.agentAuditLog.delete({
            where: { id: logToDelete.id }
        });
    }

    console.log(`[Server Action] PO ${poId} denied. Shadow objects (PO + Log) wiped.`);

    // 4. Update UI
    revalidatePath("/");
    return { success: true, status: "DENIED" };
}

export async function approveBatchPurchaseOrders(poIds: string[]) {
    if (!poIds || poIds.length === 0) throw new Error("No PO IDs provided");

    const director = new DirectorAgent();

    // Parallelize? Or sequential? Sequential safest for now to avoid race conditions on any shared resources if any (though unlikely here)
    // Parallel is better for speed. 
    // Sequential processing to avoid LLM rate limits
    for (const id of poIds) {
        try {
            await prisma.purchaseOrder.update({
                where: { id },
                data: { status: "SENT" }
            });

            await director.handlePOApproval(id);
        } catch (e) {
            console.error(`Failed to approve PO ${id}`, e);
        }
    }

    console.log(`[Server Action] Batch approved ${poIds.length} POs.`);

    // 2. Synchronizaion Fix: The "Ghost" Briefing State
    // We need to find the Director Log that spawned these POs (the Briefing) and mark it as COMPLETED.
    // Otherwise, the Briefing Card stays in the feed forever.

    // We search for a Director Log that contains *all* these PO IDs in its metadata.
    // Since metadata is JSON, we can't easily query it with strict equality in Prisma without raw SQL.
    // Strategy: Fetch recent logic (active ones) and filter in JS. Robust enough for this scale.

    const potentialBriefings = await prisma.agentAuditLog.findMany({
        where: {
            agent_type: "DIRECTOR",
            status: "PENDING"
        },
        orderBy: { created_at: "desc" },
        take: 10
    });

    for (const log of potentialBriefings) {
        const path = log.reasoning_path as any;
        const linkedIds = path?.purchase_order_ids as string[] || [];

        // Check if this briefing contains *any* of the approved IDs (Partial or Full match).
        // If the user approved the batch, we assume they approved the Briefing.
        const intersection = linkedIds.filter(id => poIds.includes(id));

        if (intersection.length > 0) {
            console.log(`[Server Action] closing Director Briefing Log ${log.id} (Ghost Repair)`);
            await prisma.agentAuditLog.update({
                where: { id: log.id },
                data: { status: "COMPLETED" }
            });
        }
    }

    revalidatePath("/");
    return { success: true };
}
