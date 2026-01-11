import crypto from 'crypto';

interface ShopifyConfig {
    apiKey: string;
    apiSecret: string;
    scopes: string;
    host: string;
}

const config: ShopifyConfig = {
    apiKey: process.env.SHOPIFY_API_KEY || "",
    apiSecret: process.env.SHOPIFY_API_SECRET || "",
    scopes: "read_products,read_inventory,read_orders,read_customers,read_shopify_payments_payouts,read_marketing_events",
    host: process.env.HOST || "http://localhost:3000"
};

/**
 * 1. Generates the Authorization URL to redirect the merchant to.
 */
export function getAuthorizationUrl(shop: string, nonce: string): string {
    const params = new URLSearchParams({
        client_id: config.apiKey,
        scope: config.scopes,
        redirect_uri: `${config.host}/api/shopify/callback`,
        state: nonce,
        'grant_options[]': 'per-user'
    });
    return `https://${shop}/admin/oauth/authorize?${params.toString()}`;
}

/**
 * 2. Validate HMAC from Shopify Callback
 */
export function validateHmac(params: URLSearchParams): boolean {
    const hmac = params.get("hmac");
    if (!hmac) return false;

    const map = new Map<string, string>();
    params.forEach((value, key) => {
        if (key !== "hmac") {
            map.set(key, value);
        }
    });

    const message = Array.from(map.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([key, value]) => `${key}=${value}`)
        .join("&");

    const generatedHmac = crypto
        .createHmac("sha256", config.apiSecret)
        .update(message)
        .digest("hex");

    return crypto.timingSafeEqual(
        Buffer.from(generatedHmac),
        Buffer.from(hmac)
    );
}

/**
 * 3. Exchange Code for Access Token
 */
export async function exchangeAccessToken(shop: string, code: string) {
    const url = `https://${shop}/admin/oauth/access_token`;
    const body = {
        client_id: config.apiKey,
        client_secret: config.apiSecret,
        code
    };

    const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

    if (!response.ok) {
        throw new Error(`Failed to exchange token: ${response.statusText}`);
    }

    return response.json();
}

/**
 * Helper: Parse Link Header for Pagination
 */
function parseLinkHeader(header: string | null) {
    if (!header) return null;
    const links = header.split(',');
    for (const link of links) {
        const match = link.match(/<([^>]+)>;\s*rel="next"/);
        if (match) {
            // The URL might be absolute or relative, but usually absolute from Shopify
            return match[1];
        }
    }
    return null;
}

/**
 * Helper: Fetch All Pages via Cursor (REST)
 */
async function fetchAllCursor<T>(initialUrl: string, accessToken: string, propertyName: string): Promise<T[]> {
    let allItems: T[] = [];
    let nextUrl: string | null = initialUrl;

    while (nextUrl) {
        console.log(`[Shopify API] Fetching page: ${nextUrl}`);
        const response = await fetch(nextUrl, {
            headers: {
                "Content-Type": "application/json",
                "X-Shopify-Access-Token": accessToken
            }
        });

        if (!response.ok) {
            console.error(`[Shopify API] Failed: ${response.statusText}`);
            if (response.status === 429) {
                // Simple retry for rate limit (Bucket Leak)
                console.warn("[Shopify API] Rate Limited. Waiting 2s...");
                await new Promise(r => setTimeout(r, 2000));
                continue; // Retry same URL
            }
            throw new Error(`Failed to fetch ${propertyName}: ${response.statusText}`);
        }

        const data = await response.json();
        const items = data[propertyName] as T[];
        if (items) {
            allItems = allItems.concat(items);
        }

        const linkHeader = response.headers.get("Link");
        nextUrl = parseLinkHeader(linkHeader);
    }

    return allItems;
}

/**
 * Helper: Fetch GraphQL
 */
async function fetchGraphQL(shop: string, accessToken: string, query: string, variables: any = {}) {
    const response = await fetch(`https://${shop}/admin/api/2024-01/graphql.json`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": accessToken
        },
        body: JSON.stringify({ query, variables })
    });

    if (!response.ok) {
        throw new Error(`GraphQL Error: ${response.statusText}`);
    }

    const json = await response.json();
    if (json.errors) {
        console.error("GraphQL Errors:", JSON.stringify(json.errors, null, 2));
        throw new Error("GraphQL Execution Failed");
    }

    return json.data;
}

/**
 * 4. Fetch Shop Info
 */
export async function fetchShopInfo(shop: string, accessToken: string) {
    const response = await fetch(`https://${shop}/admin/api/2024-01/shop.json`, {
        headers: {
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": accessToken
        }
    });
    return response.json();
}

/**
 * 5. Fetch Products (FULL - Cursor)
 */
export async function fetchProducts(shop: string, accessToken: string) {
    const url = `https://${shop}/admin/api/2024-01/products.json?limit=250&status=active`;
    const products = await fetchAllCursor<any>(url, accessToken, "products");
    return { products }; // Keep signature consistent with old one
}

/**
 * 6. Fetch Orders (SMART HISTORY - Last 365 Days)
 */
export async function fetchOrders(shop: string, accessToken: string) {
    // 365 days ago
    const date = new Date();
    date.setDate(date.getDate() - 365);
    const createdAtMin = date.toISOString();

    const url = `https://${shop}/admin/api/2024-01/orders.json?status=any&created_at_min=${createdAtMin}&limit=250&fields=id,created_at,line_items,financial_status,total_price`;
    const orders = await fetchAllCursor<any>(url, accessToken, "orders");
    return { orders };
}

/**
 * 7. Fetch Customers (FULL - Cursor)
 */
export async function fetchCustomers(shop: string, accessToken: string) {
    const url = `https://${shop}/admin/api/2024-01/customers.json?limit=250&fields=id,first_name,last_name,email,orders_count,total_spent,currency`;
    const customers = await fetchAllCursor<any>(url, accessToken, "customers");
    return { customers };
}

/**
 * 8. Fetch Shopify Payments (GraphQL)
 */
export async function fetchShopifyPayments(shop: string, accessToken: string) {
    const query = `
    {
        shopifyPaymentsAccount {
            balance {
                amount
                currencyCode
            }
            payouts(first: 10) {
                edges {
                    node {
                        id
                        amount {
                            amount
                            currencyCode
                        }
                        status
                        issuedAt
                    }
                }
            }
        }
    }
    `;
    try {
        const data = await fetchGraphQL(shop, accessToken, query);
        return data.shopifyPaymentsAccount;
    } catch (e) {
        console.warn("[Shopify API] Shopify Payments fetch failed (Store might not have it enabled):", e);
        return null;
    }
}

/**
 * 9. Fetch Marketing Events (GraphQL - Last 365 Days)
 */
export async function fetchMarketingEvents(shop: string, accessToken: string) {
    const query = `
    {
        marketingEvents(first: 50, reverse: true) {
            edges {
                node {
                    id
                    type
                    startedAt
                    endedAt
                    budget {
                        amount
                        currencyCode
                    }
                    marketingActivity {
                        title
                    }
                }
            }
        }
    }
    `;
    try {
        const data = await fetchGraphQL(shop, accessToken, query);
        return data.marketingEvents?.edges?.map((e: any) => e.node) || [];
    } catch (e) {
        console.warn("[Shopify API] Marketing Events fetch failed:", e);
        return [];
    }
}
