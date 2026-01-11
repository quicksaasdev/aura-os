"use server";

import { prisma } from "@/lib/db";
import { LogisticsAgent } from "@/agents/LogisticsAgent";
import { revalidatePath } from "next/cache";

export async function verifyShipmentAction(poId: string, imageBase64: string) {
    try {
        const po = await prisma.purchaseOrder.findUnique({
            where: { id: poId },
            include: { product: true }
        });

        if (!po) throw new Error("Purchase Order not found");
        if (!po.product) throw new Error("Purchase Order has no linked product");
        if (po.status !== "SENT") throw new Error("Purchase Order is not in SENT status");

        const agent = new LogisticsAgent();
        const result = await agent.verifyShipment(imageBase64, po);

        if (!result.discrepancyFound && result.confidence > 70) {
            // Success: Update Stock & PO Status
            await prisma.$transaction([
                // Update Product Stock
                prisma.product.update({
                    where: { id: po.product_id! },
                    data: {
                        current_stock: {
                            increment: result.observedQuantity
                        }
                    }
                }),
                // Update PO Status
                prisma.purchaseOrder.update({
                    where: { id: poId },
                    data: {
                        status: "RECEIVED",
                        vision_verified: true,
                        verified_at: new Date()
                    }
                }),
                // Log Success
                prisma.agentAuditLog.create({
                    data: {
                        // FIX 4b: Agentic Separation - Attribution to LOGISTICS
                        agent_type: "LOGISTICS",
                        action_taken: "Shipment Verified",
                        product_id: po.product_id, // RELATIONAL
                        reasoning_path: {
                            summary: `Verified arrival of ${result.observedQuantity} units of ${po.product.name}. Stock updated.`,
                            confidence: result.confidence,
                            purchase_order_id: poId,
                            vision_analysis: result.reasoning
                        }
                    }
                })
            ]);
        } else {
            // Failure: Dispute
            await prisma.agentAuditLog.create({
                data: {
                    agent_type: "LOGISTICS",
                    action_taken: "Shipment Dispute",
                    product_id: po.product_id, // RELATIONAL
                    reasoning_path: {
                        summary: `Discrepancy detected for PO ${poId}. Expected: ${po.quantity}, Observed: ${result.observedQuantity}.`,
                        reasoning: result.reasoning,
                        confidence: result.confidence,
                        purchase_order_id: poId,
                        priority: "High"
                    }
                }
            });
        }

        revalidatePath("/");
        return { success: true, result };

    } catch (error) {
        console.error("verifyShipmentAction failed:", error);
        return { success: false, error: "Verification failed" };
    }
}
