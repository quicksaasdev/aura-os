import { Product, PurchaseOrder, PurchaseOrderStatus } from "@prisma/client";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { prisma } from "@/lib/db";

export interface CreativeAssetResult {
    id?: string;
    type: "EMAIL" | "SOCIAL_POST" | "TIKTOK_SCRIPT";
    content: string;
    generated_at: Date;
    status?: string;
    purchase_order_id?: string;
    release_date?: Date;
}

export class CreativeAgent {
    private genAI: GoogleGenerativeAI | null = null;
    private model: any = null;

    // "Obsidian Glass" System Prompt (Enigmatic/Architectural Upgrade)
    private readonly SYSTEM_PROMPT = `
    SYSTEM: You are the Aura Creative Agent. The Architect of Obsidian Glass.
    
    ARCHITECTURAL VOCABULARY:
    - Use words like: Monolith, Vessel, Threshold, Synthesis, Eternal, Void.
    - Avoid: Sale, Get, Buy, limited, fast, amazing.
    
    CAMPAIGN COHESION:
    You are writing one chapter of a larger story. Your tone must be consistent with the 
    provided history, but you must find a new 'Angle of Reveal' (e.g., if the last asset 
    focused on 'Texture', you focus on 'Light').
    
    BRAND IDENTITY:
    - **Tone**: Enigmatic, architectural, almost sovereign. Less is more.
    - **Aesthetic**: Deep onyx, matte gold, frosted glass, hyper-clean.
    - **Philosopy**: We do not sell; we reveal. We do not shout; we whisper.
    - **Forbidden**: Emojis, exclamation marks, slang, cheerful marketing speak.
    
    YOUR GOAL:
    Draft copy that feels like an inscription on a monolith. High status. Timeless.
    `;

    /**
     * Fetch recent creative history to avoid repetition (Campaign Cohesion)
     */
    private async getCreativeHistory(limit: number = 3): Promise<string> {
        try {
            const assets = await this.db.creativeAsset.findMany({
                orderBy: { generated_at: 'desc' },
                take: limit,
                select: { content: true }
            });
            if (assets.length === 0) return "No previous context.";
            return assets.map((a: any) => `"${a.content}"`).join("\n");
        } catch (e) {
            return "History unavailable.";
        }
    }

    constructor(dbClient?: any) {
        const apiKey = process.env.GEMINI_API_KEY;
        if (apiKey) {
            this.genAI = new GoogleGenerativeAI(apiKey);
            this.model = this.genAI.getGenerativeModel({ model: "gemini-flash-latest" });
        } else {
            console.warn("WARN: GEMINI_API_KEY not found. Creative Agent running in limited mode.");
        }
        // Allow dependency injection for testing
        if (dbClient) {
            (this as any).db = dbClient;
        }
    }

    // Helper to get db client
    private get db() {
        return (this as any)._db || prisma;
    }

    private set db(value: any) {
        (this as any)._db = value;
    }

    /**
     * Generates a campaign asset based on product status and inventory context.
     */
    public async generateCampaign(product: Product & { supplier?: any }, poContext?: PurchaseOrder): Promise<CreativeAssetResult | null> {
        if (!this.model) return null;

        let prompt = "";
        let type: "EMAIL" | "SOCIAL_POST" = "SOCIAL_POST";
        let status: "LIVE" | "STAGED" = "LIVE";
        let releaseDate: Date | undefined;

        // STAGING LOGIC:
        // If we have a PO context, we check the Lead Time.
        // If (Arrival - 3 Days) > Today, we set status to STAGED.
        if (poContext && product.supplier) {
            const leadTime = product.supplier.lead_time_days || 7;
            const arrivalDate = new Date(poContext.created_at);
            arrivalDate.setDate(arrivalDate.getDate() + leadTime);

            const stagingDate = new Date(arrivalDate);
            stagingDate.setDate(stagingDate.getDate() - 3); // Release 3 days before arrival

            if (stagingDate > new Date()) {
                status = "STAGED";
                releaseDate = stagingDate;
            }
        }

        const history = await this.getCreativeHistory(3);

        const negativeContext = `
        NEGATIVE CONTEXT (DO NOT REPEAT):
        The following phrases/themes have been used recently. Do not recycle them.
        ${history}
        `;

        // Logic 1: PO Sent -> 'Coming Soon' Email
        // Fix: Trust the intent if poContext is provided, don't strict check status due to race conditions.
        if (poContext) {
            type = "EMAIL";
            prompt = `
            ${this.SYSTEM_PROMPT}

            TASK: Write a "Coming Soon" email newsletter draft.
            PRODUCT: ${product.name}
            CONTEXT: A fresh batch has just been ordered from the supplier. It is en route.
            
            ${negativeContext}

            GUIDELINES:
            - Subject Line: Abstract, intriguing (e.g., "The Return.", "Incoming.").
            - Body: Brief. Build anticipation. Focus on the scarcity and the craftsmanship.
            - CTA: "Join the Waitlist" or "Prepare."
            `;
        }
        // Logic 2: Low Stock -> 'Final Call' Social Post
        else if (product.current_stock < 10 && product.current_stock > 0) {
            type = "SOCIAL_POST";
            prompt = `
            ${this.SYSTEM_PROMPT}

            TASK: Write a "Final Call" social media caption (Instagram/Twitter).
            PRODUCT: ${product.name}
            STOCK LEVEL: ${product.current_stock} units remaining.
            
            ${negativeContext}

            GUIDELINES:
            - Length: Under 280 chars.
            - Vibe: Urgent but calm. "It is leaving." 
            - No hashtags like #sale. Use #Aura #Obsidian.
            `;
        } else {
            // Default or no action needed
            return null;
        }

        try {
            const result = await this.model.generateContent(prompt);
            const content = result.response.text().replace(/```(json|markdown)?/g, '').replace(/```/g, '').trim();

            // Save to DB
            const savedAsset = await this.db.creativeAsset.create({
                data: {
                    product_id: product.id,
                    type: type,
                    content: content,
                    purchase_order_id: poContext ? poContext.id : undefined,
                    status: status // "STAGED" or "LIVE"
                }
            });

            return {
                id: savedAsset.id,
                type: type,
                content: content,
                generated_at: savedAsset.generated_at,
                status: status,
                purchase_order_id: poContext ? poContext.id : undefined,
                release_date: releaseDate
            };

        } catch (error) {
            console.error("Creative Agent Campaign Gen Failed:", error);
            return null;
        }
    }

    /**
     * Generates a structural TikTok script for a product.
     */
    public async generateTikTokScript(product: Product): Promise<CreativeAssetResult | null> {
        if (!this.model) return null;

        const prompt = `
        ${this.SYSTEM_PROMPT}

        TASK: Create a structural TikTok/Reels script.
        PRODUCT: ${product.name}
        PRICE: $${product.retail_price}
        
        OUTPUT FORMAT (Strictly follow this structure):
        [0-3s] HOOK: (Visual + Audio hook to stop scrolling)
        [3-15s] BODY: (Showcase the product in use, focus on the 'Obsidian Glass' aesthetic)
        [15-30s] PAYOFF: (The result, the feeling of ownership)
        CTA: (Minimalist call to action)

        Make it visual and moody.
        `;

        try {
            const result = await this.model.generateContent(prompt);
            const content = result.response.text().replace(/```(json|markdown)?/g, '').replace(/```/g, '').trim();

            const savedAsset = await this.db.creativeAsset.create({
                data: {
                    product_id: product.id,
                    type: "TIKTOK_SCRIPT",
                    content: content
                }
            });

            return {
                id: savedAsset.id,
                type: "TIKTOK_SCRIPT",
                content: content,
                generated_at: savedAsset.generated_at
            };

        } catch (error) {
            console.error("TikTok Script Gen Failed:", error);
            return null;
        }
    }
    /**
     * [DIRECTOR-CALLED]
     * Analyzes the Brand Health based on product catalog presentation.
     */
    /**
     * [DIRECTOR-CALLED]
     * Analyzes the Brand Health based on product catalog presentation.
     * NOW: Uses "Deep LLM" to audit the aesthetic consistency.
     */
    public async analyzeBrandHealth(merchantId: string, products: any[]): Promise<any> {
        console.log(`[CreativeAgent] Analyzing Brand Health for ${merchantId}...`);

        // 1. Price Consistency Check
        const prices = products.map(p => p.retail_price);
        const avgPrice = prices.reduce((a, b) => a + b, 0) / (prices.length || 1);

        // 2. Sample 5 products
        const sampleTitles = products.slice(0, 5).map(p => p.name).join(", ");

        let brandVibe = "Accessible";
        if (avgPrice > 100) brandVibe = "Premium / Luxury";
        else if (avgPrice > 50) brandVibe = "Mid-Market";

        // 3. Naming Conventions (Heuristic)
        const longNames = products.filter(p => p.name.length > 50).length;
        const concise = longNames < (products.length * 0.2);

        let summary = `Brand presents as ${brandVibe}. Naming conventions are ${concise ? "sharp and modern" : "cluttered"}. Recommended Action: ${concise ? "Maintain minimalist tone." : "Refine product titles for higher conversion."}`;

        // 4. LLM Vibe Audit
        if (this.model) {
            try {
                const prompt = `
                SYSTEM: You are the Aura Creative Director. The Arbiter of Taste.
                TASK: Audit the Brand Voice of this merchant.
                
                DATA:
                - Average Price Point: $${avgPrice.toFixed(2)} (Implied Vibe: ${brandVibe})
                - Product Samples: ${sampleTitles}
                
                OUTPUT:
                Write a 2-sentence "Brand Audit".
                - Critique the product names (Are they poetic? Technical? Boring?).
                - Define the specific "Aesthetic" (e.g., "Cyber-Industrial", "Soft-Minimalist", "Generic Dropship").
                - Be sophisticated and opinionated.
                `;

                const result = await this.model.generateContent(prompt);
                summary = result.response.text();
            } catch (e) {
                console.error("Brand Audit Failed", e);
            }
        }

        return {
            metrics: {
                brandVibe,
                avgPricePoint: avgPrice.toFixed(2),
                namingConsistency: concise ? "Concise (High)" : "Verbose (Low)"
            },
            summary: summary.trim()
        };
    }

    /**
     * [DIRECTOR-CALLED]
     * Simulates a Brand Identity for a new vessel (Oracle).
     * NOW: Uses "Real AI" to hallucinate a unique soul for the company.
     */
    public async simulateBrandIdentity(intent: string): Promise<any> {
        if (!this.model) {
            const vibes = ["Minimalist", "Industrial", "Cyberpunk", "Organic", "Heritage"];
            return {
                vibe: vibes[Math.floor(Math.random() * vibes.length)] + " (Fallback)",
                colorPalette: ["Obsidian", "Gold", "Neural Grey"],
                coreValues: ["sovereignty", "velocity", "precision"],
                missionStatement: `To dominate the ${intent} market through superior logistics and aesthetic precision.`
            };
        }

        const prompt = `
        SYSTEM: You are the Aura Creative Agent. The Architect.
        CONTEXT: A new Merchant wants to build a store focused on: "${intent}".
        
        TASK:
        Generate a "Sovereign Brand Identity" for this intent.
        
        GUIDELINES:
        - Vibe: One word (e.g., 'Ethereal', 'Brutalist', 'Hyper-Organic').
        - Colors: 3 abstract color names (e.g., 'Void Black', 'Neon Rust', 'Deep Moss').
        - Mission: High-status, enigmatic, philosophical. Not salesy.
        
        OUTPUT FORMAT (JSON ONLY):
        {
            "vibe": "Adjective",
            "colorPalette": ["Color1", "Color2", "Color3"],
            "coreValues": ["Value1", "Value2", "Value3"],
            "missionStatement": "The mission string."
        }
        `;

        try {
            const result = await this.model.generateContent(prompt);
            const text = result.response.text();
            const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
            const parsed = JSON.parse(jsonStr);

            return parsed;
        } catch (e) {
            console.error("Brand Simulation Failed", e);
            return {
                vibe: "Static (Error)",
                colorPalette: ["Obsidian", "Gold", "Neural Grey"],
                coreValues: ["sovereignty", "velocity", "precision"],
                missionStatement: `To dominate the ${intent} market through superior logistics and aesthetic precision.`
            };
        }
    }
}
