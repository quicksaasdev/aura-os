"use server";

import {
    generateRegistrationOptions,
    verifyRegistrationResponse,
    generateAuthenticationOptions,
    verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import crypto from "crypto";
import { decrypt } from "@/lib/security";
import { prisma } from "@/lib/db";
import { headers, cookies } from "next/headers";

// Helper to resolve RP_ID and Origin dynamically from request context
async function getRpSettings() {
    const headersList = await headers();
    const host = headersList.get("host") || "localhost";

    // RP_ID is just the hostname (no port)
    // If host has port (localhost:3000), strip it.
    // However, if it's an ngrok url (foo.ngrok.app), it usually doesn't have a port in the exposed URL, 
    // or if it does, RP ID spec says it should be the domain.
    // SimpleWebAuthn usually expects just the domain.
    const rpID = host.split(":")[0];

    // Origin needs protocol. We assume HTTPS for ngrok/production, HTTP for localhost.
    const protocol = host.includes("localhost") ? "http" : "https";
    const origin = `${protocol}://${host}`;

    return { rpID, origin };
}

// --- REGISTRATION (Sovereign Seal Creation) ---

export async function getRegistrationOptions(merchantId: string) {
    const { rpID, origin } = await getRpSettings();

    const merchant = await prisma.merchant.findUnique({
        where: { id: merchantId },
        include: { authenticators: true }
    });

    if (!merchant) throw new Error("Merchant not found");

    const options = await generateRegistrationOptions({
        rpName: "Aura OS",
        rpID,
        userID: new TextEncoder().encode(merchant.id),
        userName: merchant.name || "Commander",
        attestationType: "none",
        excludeCredentials: merchant.authenticators.map((auth: any) => ({
            id: auth.credentialID,
            transports: auth.transports ? (auth.transports.split(",") as any) : undefined,
        })),
        authenticatorSelection: {
            residentKey: "preferred",
            userVerification: "preferred",
            authenticatorAttachment: "platform", // TouchID/FaceID prefer platform
        },
    });

    // Store challenge in cookie for verification
    const cookieStore = await cookies();
    cookieStore.set("aura_reg_challenge", options.challenge, { httpOnly: true, secure: process.env.NODE_ENV === "production" });

    return options;
}

export async function verifyRegistration(response: any, merchantId: string) {
    const { rpID, origin } = await getRpSettings();
    const cookieStore = await cookies();
    const challenge = cookieStore.get("aura_reg_challenge")?.value;

    if (!challenge) throw new Error("Challenge expired");

    const verification = await verifyRegistrationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
    });

    if (verification.verified && verification.registrationInfo) {
        const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
        const { id: credentialID, publicKey: credentialPublicKey, counter } = credential;

        await prisma.authenticator.create({
            data: {
                credentialID,
                credentialPublicKey: Buffer.from(credentialPublicKey).toString("base64"),
                counter: BigInt(counter),
                credentialDeviceType,
                credentialBackedUp,
                merchant_id: merchantId,
            },
        });

        // SOVEREIGN FUNDING: Only fund the vessel after the Key is sealed.
        const blueprintLog = await prisma.agentAuditLog.findFirst({
            where: {
                merchant_id: merchantId,
                action_taken: "GENESIS_BLUEPRINT"
            }
        });

        const blueprint = blueprintLog?.reasoning_path as any;
        const initialBalance = blueprint?.initialBudget ? Number(blueprint.initialBudget) : 10000.00;

        await prisma.financialAccount.create({
            data: {
                merchant_id: merchantId,
                balance: initialBalance,
                fixed_overhead: 500.00,
                operational_reserve: 0.20,
                revenue_attribution: {
                    source: "Aura Genesis",
                    terms: "2% Success Fee",
                    blueprint_snapshot: blueprint ? JSON.stringify(blueprint) : undefined,
                    accepted_at: new Date().toISOString()
                }
            }
        });


        // Cleanup challenge
        cookieStore.delete("aura_reg_challenge");

        // Create Sovereign Session
        cookieStore.set("aura_session", merchantId, { httpOnly: true, secure: true, maxAge: 60 * 60 * 24 * 30 }); // 30 days

        return { success: true, merchantId: merchantId };
    }

    return { success: false };
}

// --- PROVISIONAL REGISTRATION (Seal-First) ---

export async function getProvisionalRegistrationOptions(shop: string) {
    const { rpID } = await getRpSettings();
    // We don't have a merchant ID yet, so we generate a temporary random ID for the authenticator ceremony
    const tempUserId = crypto.randomBytes(32);

    const options = await generateRegistrationOptions({
        rpName: "Aura OS (Provisional)",
        rpID,
        userID: tempUserId,
        userName: shop,
        attestationType: "none",
        authenticatorSelection: {
            residentKey: "preferred",
            userVerification: "preferred",
            authenticatorAttachment: "platform",
        },
    });

    const cookieStore = await cookies();
    cookieStore.set("aura_reg_challenge", options.challenge, { httpOnly: true, secure: process.env.NODE_ENV === "production" });

    return options;
}

export async function verifyProvisionalRegistration(response: any, provisionalData: { shop: string, accessToken: string, email: string, commanderName: string }) {
    const { rpID, origin } = await getRpSettings();
    const cookieStore = await cookies();
    const challenge = cookieStore.get("aura_reg_challenge")?.value;

    if (!challenge) throw new Error("Challenge expired");

    const verification = await verifyRegistrationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
    });

    if (verification.verified && verification.registrationInfo) {
        const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
        const { id: credentialID, publicKey: credentialPublicKey, counter } = credential;

        // --- ZOMBIE FIX: ATOMIC TRANSACTION ---
        // Create Merchant, Authenticator, and Financial Account in one go.

        try {
            const result = await prisma.$transaction(async (tx: any) => {
                // 1. Check for Existing Merchant (Idempotency)
                const email = decrypt(provisionalData.email);

                let merchant = await tx.merchant.findUnique({
                    where: { email }
                });

                if (!merchant && provisionalData.shop) {
                    merchant = await tx.merchant.findFirst({
                        where: { shopify_domain: provisionalData.shop }
                    });
                }

                if (merchant) {
                    // UPDATE existing
                    merchant = await tx.merchant.update({
                        where: { id: merchant.id },
                        data: {
                            shopify_access_token: provisionalData.accessToken, // Update token
                            shopify_domain: provisionalData.shop
                        }
                    });
                } else {
                    // CREATE new
                    merchant = await tx.merchant.create({
                        data: {
                            name: provisionalData.commanderName,
                            email: email, // Decrypted email
                            intent: "Shopify Migration",
                            vessel_source: "SHOPIFY",
                            shopify_domain: provisionalData.shop,
                            shopify_access_token: provisionalData.accessToken
                        }
                    });

                    // 3. Create Financial Account (Only for new)
                    await tx.financialAccount.create({
                        data: {
                            merchant_id: merchant.id,
                            balance: 10000.00,
                            fixed_overhead: 500.00,
                            operational_reserve: 0.20,
                            revenue_attribution: {
                                source: "Aura Genesis",
                                terms: "2% Success Fee",
                                accepted_at: new Date().toISOString()
                            }
                        }
                    });
                }

                // 2. Create Authenticator (Always try to add the new key)
                // Check if key exists first to avoid dupes? 
                // schema: credentialID is @id. 
                const existingAuth = await tx.authenticator.findUnique({ where: { credentialID } });
                if (!existingAuth) {
                    await tx.authenticator.create({
                        data: {
                            credentialID,
                            credentialPublicKey: Buffer.from(credentialPublicKey).toString("base64"),
                            counter: BigInt(counter),
                            credentialDeviceType,
                            credentialBackedUp,
                            merchant_id: merchant.id,
                        },
                    });
                }

                return merchant;
            });

            // Cleanup challenge
            cookieStore.delete("aura_reg_challenge");

            // Create Sovereign Session
            cookieStore.set("aura_session", result.id, { httpOnly: true, secure: true, maxAge: 60 * 60 * 24 * 30 }); // 30 days

            // TRIGGER INGESTION (Non-Blocking / Safe)
            // Debugging via file since console is hidden
            const fs = await import('fs');
            const logPath = 'debug_ingest.log';
            const log = (msg: string) => fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${msg}\n`);

            log(`Triggering Auto-Ingest for Merchant: ${result.id}`);
            log(`Token Present: ${!!result.shopify_access_token}`);
            log(`Token Length: ${result.shopify_access_token ? result.shopify_access_token.length : 0}`);
            log(`Shop Domain: ${result.shopify_domain}`);

            try {
                // Use Static import if possible, but dynamic is fine if we suspect circular deps.
                // Re-importing to be safe
                const { VesselIngestor } = await import("@/services/vessel-ingestor");

                log("Calling VesselIngestor.ingestCatalog...");
                const status = await VesselIngestor.ingestCatalog(result.id, result.shopify_domain!, result.shopify_access_token!);
                log(`Ingestion Result: ${JSON.stringify(status)}`);
            } catch (ingestError: any) {
                log(`Ingestion CRITICAL FAILURE: ${ingestError.message} \n ${ingestError.stack}`);
                console.error("[SEAL] Ingestion CRITICAL FAILURE:", ingestError);
            }

            return { success: true, merchantId: result.id };

        } catch (error) {
            console.error("Provisional Transaction Failed:", error);
            return { success: false, error: "Transaction Failed" };
        }
    }

    return { success: false };
}

// --- GENESIS REGISTRATION (Scratch Flow - Seal First) ---
// Atomic transaction to create Merchant, Auth, Finance, and Inventory from Blueprint

export async function verifyGenesisRegistration(response: any, genesisData: {
    commanderName: string,
    intent: string,
    email: string,
    blueprint: any
}) {
    const { rpID, origin } = await getRpSettings();
    const cookieStore = await cookies();
    const challenge = cookieStore.get("aura_reg_challenge")?.value;

    if (!challenge) throw new Error("Challenge expired");

    const verification = await verifyRegistrationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
    });

    if (verification.verified && verification.registrationInfo) {
        const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo;
        const { id: credentialID, publicKey: credentialPublicKey, counter } = credential;

        try {
            const result = await prisma.$transaction(async (tx: any) => {
                // 1. Create Merchant
                const merchant = await tx.merchant.create({
                    data: {
                        name: genesisData.commanderName,
                        email: genesisData.email,
                        intent: genesisData.intent,
                        vessel_source: "SCRATCH"
                    }
                });

                // 2. Create Authenticator
                await tx.authenticator.create({
                    data: {
                        credentialID,
                        credentialPublicKey: Buffer.from(credentialPublicKey).toString("base64"),
                        counter: BigInt(counter),
                        credentialDeviceType,
                        credentialBackedUp,
                        merchant_id: merchant.id,
                    },
                });

                // 3. Create Financial Account (Funded from Blueprint)
                const initialBalance = genesisData.blueprint?.initialBudget || 10000.00;

                await tx.financialAccount.create({
                    data: {
                        merchant_id: merchant.id,
                        balance: initialBalance,
                        fixed_overhead: 500.00,
                        operational_reserve: 0.20,
                        revenue_attribution: {
                            source: "Aura Genesis",
                            terms: "2% Success Fee",
                            blueprint_snapshot: JSON.stringify(genesisData.blueprint),
                            accepted_at: new Date().toISOString()
                        }
                    }
                });

                // 4. Log the Blueprint (Audit Trail)
                await tx.agentAuditLog.create({
                    data: {
                        merchant_id: merchant.id,
                        agent_type: "DIRECTOR",
                        action_taken: "GENESIS_BLUEPRINT",
                        reasoning_path: genesisData.blueprint,
                        status: "COMPLETED"
                    }
                });

                // 5. Bootstrap Reality (Inventory Creation)
                // We create the actual Product/Supplier records here, ATOMICALLY.
                const blueprint = genesisData.blueprint;
                if (blueprint && blueprint.suppliers && Array.isArray(blueprint.suppliers)) {
                    for (const s of blueprint.suppliers) {
                        const supplier = await tx.supplier.create({
                            data: {
                                name: s.name,
                                contact_email: `supply.${Date.now()}@aura.network`,
                                lead_time_days: s.leadTime || 7,
                                min_order_quantity: 50,
                                merchant_id: merchant.id // Scoped
                            }
                        });

                        if (blueprint.productName) {
                            await tx.product.create({
                                data: {
                                    merchant_id: merchant.id,
                                    name: blueprint.productName,
                                    sku: `GEN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                                    current_stock: 0,
                                    reorder_point: 100,
                                    unit_cost: (initialBalance) / 500, // Heuristic
                                    retail_price: ((initialBalance) / 500) * 2.5,
                                    supplier_id: supplier.id,
                                    sales_velocity: 0 // Will trigger Fix 5 (zero trap) logic later
                                }
                            });
                        }
                    }
                }

                return merchant;
            });

            // Cleanup
            cookieStore.delete("aura_reg_challenge");

            // Create Session
            cookieStore.set("aura_session", result.id, { httpOnly: true, secure: true, maxAge: 60 * 60 * 24 * 30 });

            return { success: true, merchantId: result.id };

        } catch (error) {
            console.error("Genesis Transaction Failed:", error);
            return { success: false, error: "Transaction Failed" };
        }
    }

    return { success: false };
}

// --- AUTHENTICATION (Returning Commander) ---

export async function getAuthenticationOptions() {
    const { rpID } = await getRpSettings();
    // Sovereign Login: Discoverable Credentials (User Handle not required)
    const options = await generateAuthenticationOptions({
        rpID,
        userVerification: "preferred",
        // Allow any credential signed by this RP (Resident Key)
    });

    // Store challenge
    const cookieStore = await cookies();
    cookieStore.set("aura_auth_challenge", options.challenge, { httpOnly: true, secure: process.env.NODE_ENV === "production" });

    return options;
}

export async function verifyAuthentication(response: any) {
    const { rpID, origin } = await getRpSettings();
    const cookieStore = await cookies();
    const challenge = cookieStore.get("aura_auth_challenge")?.value;

    if (!challenge) throw new Error("Challenge expired");

    // 1. Find Authenticator in DB
    const authenticator = await prisma.authenticator.findUnique({
        where: { credentialID: response.id }
    });

    if (!authenticator) throw new Error("Authenticator not found");

    // 2. Verify Signature
    const verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        credential: {
            id: authenticator.credentialID,
            publicKey: new Uint8Array(Buffer.from(authenticator.credentialPublicKey, "base64")),
            counter: Number(authenticator.counter),
            transports: authenticator.transports ? (authenticator.transports.split(",") as any) : undefined,
        }
    });

    if (verification.verified) {
        const { authenticationInfo } = verification;

        // 3. Update Counter
        await prisma.authenticator.update({
            where: { credentialID: authenticator.credentialID },
            data: { counter: BigInt(authenticationInfo.newCounter) }
        });

        // 4. Create Session
        cookieStore.delete("aura_auth_challenge");
        cookieStore.set("aura_session", authenticator.merchant_id, { httpOnly: true, secure: true, maxAge: 60 * 60 * 24 * 30 }); // 30 days

        // Return merchant info for redirect
        const merchant = await prisma.merchant.findUnique({ where: { id: authenticator.merchant_id } });
        return { success: true, commanderName: merchant?.name || "Commander" };
    }

    return { success: false };
}
