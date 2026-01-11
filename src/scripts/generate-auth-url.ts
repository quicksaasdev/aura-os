
import 'dotenv/config';
import { getAuthorizationUrl } from '../lib/shopify-oauth';

async function main() {
    const shop = "aura-96313.myshopify.com";
    const nonce = "reauth_" + Date.now();

    console.log("HOST ENV:", process.env.HOST);

    const url = getAuthorizationUrl(shop, nonce);
    console.log("\n🔐 OAuth URL:");
    console.log(url);
}

main().catch(console.error);
