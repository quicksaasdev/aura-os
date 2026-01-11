import { NextRequest, NextResponse } from "next/server";
import { validateHmac, exchangeAccessToken, fetchShopInfo } from "@/lib/shopify-oauth";
import { prisma } from "@/lib/db";
import { SourcingAgent } from "@/agents/SourcingAgent";
import { encrypt } from "@/lib/security";
import { VesselIngestor } from "@/services/vessel-ingestor";

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const shop = searchParams.get("shop");
    const code = searchParams.get("code");
    const hmac = searchParams.get("hmac");

    if (!shop || !code || !hmac) {
        return NextResponse.json({ error: "Invalid callback parameters" }, { status: 400 });
    }

    // 1. Verify Security (HMAC)
    // Note: TypeScript might complain about URLSearchParams iteration if not standard.
    // The lib handles it. passing the raw searchParams object via URL.
    const isValid = validateHmac(searchParams);
    if (!isValid) {
        console.error("HMAC Validation Failed. Params:", Object.fromEntries(searchParams));
        return NextResponse.json({ error: "HMAC validation failed" }, { status: 403 });
    }

    try {
        // 2. Exchange Token
        const tokenResponse = await exchangeAccessToken(shop, code);
        const accessToken = tokenResponse.access_token;

        // 3. Fetch Shop Info
        const { shop: shopData } = await fetchShopInfo(shop, accessToken);

        // --- FIX: AUTO-PERSIST TOKEN (Bypass Seal for existing merchants) ---
        const existingMerchant = await prisma.merchant.findFirst({
            where: { shopify_domain: shop }
        });

        if (existingMerchant) {
            console.log(`[OAuth] Updating existing merchant: ${existingMerchant.id}`);
            await prisma.merchant.update({
                where: { id: existingMerchant.id },
                data: { shopify_access_token: accessToken } // Save RAW/Encrypted token as needed. DB expects string.
            });
        }
        // -------------------------------------------------------------------

        // 4. Retrieve Commander Name
        const commanderCookie = req.cookies.get("aura_commander_pending");
        const commanderName = commanderCookie?.value || shopData.shop_owner || "Sovereign Merchant";

        // 5. Encrypt Sensitive Data for Handoff (Seal-First Architecture)
        const encryptedToken = encrypt(accessToken);
        const encryptedEmail = encrypt(shopData.email || `commander.${Date.now()}@aura.network`);

        // 6. Redirect to Sovereign Seal (No DB Write yet - Wait, now we did write for existing)
        const baseUrl = process.env.HOST || new URL("-", req.url).origin;
        const redirectUrl = new URL("/seal", baseUrl);

        redirectUrl.searchParams.set("shop", shop);
        redirectUrl.searchParams.set("access_token", encryptedToken); // Handing off the key
        redirectUrl.searchParams.set("commander", commanderName);
        redirectUrl.searchParams.set("email", encryptedEmail);
        redirectUrl.searchParams.set("mode", "provisional"); // State flag

        const res = NextResponse.redirect(redirectUrl);

        // Clean up cookie
        res.cookies.delete("aura_commander_pending");

        return res;

    } catch (error: any) {
        console.error("OAuth Error:", error);
        return NextResponse.json({
            error: "Failed to complete handshake",
            details: error.message || String(error),
            hint: "Check server logs for full stack trace."
        }, { status: 500 });
    }
}
