"use server";

import { prisma } from "@/lib/db";
import { SourcingAgent } from "@/agents/SourcingAgent";
import { DirectorAgent } from "@/agents/DirectorAgent"; // Added import for DirectorAgent

// 1. Separate Action for "Drafting" (The Sourcing Agent's work)
export async function draftGenesis(intent: string, merchantId?: string) {
    try {
        // 3. Generate Blueprint (Director-Led)
        const director = new DirectorAgent();
        // Determine source from Merchant or context
        // Ideally we pass this in. For now, rely on intent detection or simple branching.
        // If merchant has shopify_access_token (even provisional), it's SHOPIFY.

        // We need to fetch the temp merchant to know the source?
        // Or we just pass "SCRATCH" for now if intent is present, or "SHOPIFY" if existing.

        // For this refactor, we are inside `draftGenesis` which takes `intent` and `merchantId`.
        // If merchantId exists, we check if it's a shopify merchant.

        let source = "SCRATCH";
        if (merchantId) {
            const m = await prisma.merchant.findUnique({ where: { id: merchantId } });
            if (m?.shopify_access_token) source = "SHOPIFY";
        }

        const blueprint = await director.generateBlueprint(intent, source, merchantId || "anon");

        // Return early for UI preview
        return { success: true, blueprint };
    } catch (e) {
        console.error("Draft Genesis Failed:", e);
        return { success: false, error: "Draft failed" };
    }
}

// 2. Commit Action (Persist the vessel)
export async function initializeSovereignVessel(intent: string, commanderName: string, blueprint?: any, source: string = "SCRATCH", merchantId?: string) {
    try {
        let finalMerchantId = merchantId;

        // 1. Create Merchant IF NOT EXISTS
        if (!finalMerchantId) {
            const fakeEmail = `commander.${Date.now()}@sovereign-aura.ai`;
            // Use blueprint financials if available, otherwise defaults

            const merchant = await prisma.merchant.create({
                data: {
                    name: commanderName,
                    intent: intent,
                    email: fakeEmail,
                    vessel_source: source,
                    // ZOMBIE FIX: Financial Account is now deferred until Biometric Seal (auth.ts)
                }
            });
            finalMerchantId = merchant.id;
            console.log(`[GENESIS] Sovereign Vessel Created: ${finalMerchantId}`);
        } else {
            console.log(`[GENESIS] Sovereign Vessel Resumed: ${finalMerchantId}`);
        }

        // 2. Blueprint Persistence (Sidecar Storage)
        if (blueprint) {
            await prisma.agentAuditLog.create({
                data: {
                    merchant_id: finalMerchantId!,
                    agent_type: "DIRECTOR",
                    action_taken: "GENESIS_BLUEPRINT",
                    reasoning_path: blueprint, // Storing full blueprint for hydration later
                    status: "COMPLETED"
                }
            });

            // 3. Bootstrap Reality (ONLY FOR SCRATCH VESSELS)
            // If this is a migration, we ALREADY ingested real products in verifyProvisionalRegistration.
            // We should NOT create fake "From Blueprint" products.
            if (source === "SCRATCH" && blueprint.suppliers && Array.isArray(blueprint.suppliers)) {
                for (const s of blueprint.suppliers) {
                    const supplier = await prisma.supplier.create({
                        data: {
                            name: s.name,
                            contact_email: `supply.${Date.now()}@aura.network`, // Mock
                            lead_time_days: s.leadTime || 7,
                            min_order_quantity: 50,
                            merchant_id: finalMerchantId! // Fix 1: Tenant Isolation
                        }
                    });

                    // Create Product linked to this supplier
                    if (blueprint.productName) {
                        await prisma.product.create({
                            data: {
                                merchant_id: finalMerchantId,
                                name: blueprint.productName,
                                sku: `GEN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                                current_stock: 0, // Zero until funded & ordered
                                reorder_point: 100,
                                unit_cost: (blueprint.initialBudget || 5000) / 500, // Rough heuristic
                                retail_price: ((blueprint.initialBudget || 5000) / 500) * 2.5,
                                supplier_id: supplier.id,
                                sales_velocity: 0
                            }
                        });
                    }
                }
            }
        }

        return { success: true, merchantId: finalMerchantId, blueprint };

    } catch (error) {
        console.error("[GENESIS] Failed to initialize vessel:", error);
        return { success: false, error: "Initialization failed" };
    }
}
