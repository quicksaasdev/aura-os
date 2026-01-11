import { GoogleGenerativeAI } from "@google/generative-ai";

// Mock Data
const product = {
    id: "mock-product-id",
    sku: "TEST-AURA-002",
    name: "Obsidian Void Mugs (Mock)",
    current_stock: 5,
    reorder_point: 20,
    unit_cost: 10.00,
    retail_price: 35.00
};

// Embedded CreativeAgent for verification
class CreativeAgent {
    private genAI: GoogleGenerativeAI | null = null;
    private model: any = null;
    private db: any;

    private readonly SYSTEM_PROMPT = `
    SYSTEM: You are the Aura Creative Agent, the voice of the "Obsidian Glass" brand.
    
    BRAND IDENTITY:
    - **Tone**: Elite, minimalist, luxury, slightly enigmatic.
    - **Aesthetic**: Deep onyx, matte gold, frosted glass, hyper-clean.
    - **Keywords**: Sovereignty, clarity, essence, timeless, curated.
    - **Forbidden**: Emojis (use sparingly if ever), exclamation marks (max 1), "Hey guys", "Cheap", "Deal".
    
    YOUR GOAL:
    Generate high-status marketing copy that feels like an invitation to a secret society, not a sales pitch.
    `;

    constructor(dbMock: any) {
        const apiKey = process.env.GEMINI_API_KEY;
        if (apiKey) {
            this.genAI = new GoogleGenerativeAI(apiKey);
            this.model = this.genAI.getGenerativeModel({ model: "gemini-flash-latest" });
        } else {
            console.warn("WARN: GEMINI_API_KEY not found.");
        }
        this.db = dbMock;
    }

    public async generateCampaign(product: any, poContext?: any) {
        if (!this.model) return null;

        let prompt = "";
        let type = "SOCIAL_POST";

        if (poContext && poContext.status === "SENT") {
            type = "EMAIL";
            prompt = `
            ${this.SYSTEM_PROMPT}

            TASK: Write a "Coming Soon" email newsletter draft.
            PRODUCT: ${product.name}
            CONTEXT: A fresh batch has just been ordered from the supplier. It is en route.
            
            GUIDELINES:
            - Subject Line: Abstract, intriguing (e.g., "The Return.", "Incoming.").
            - Body: Brief. Build anticipation. Focus on the scarcity and the craftsmanship.
            - CTA: "Join the Waitlist" or "Prepare."
            `;
        }
        else if (product.current_stock < 10) {
            type = "SOCIAL_POST";
            prompt = `
            ${this.SYSTEM_PROMPT}

            TASK: Write a "Final Call" social media caption (Instagram/Twitter).
            PRODUCT: ${product.name}
            STOCK LEVEL: ${product.current_stock} units remaining.
            
            GUIDELINES:
            - Length: Under 280 chars.
            - Vibe: Urgent but calm. "It is leaving." 
            - No hashtags like #sale. Use #Aura #Obsidian.
            `;
        } else {
            return null;
        }

        try {
            const result = await this.model.generateContent(prompt);
            const content = result.response.text();

            console.log(`[Generated ${type}]:`, content);

            // Mock DB Save
            await this.db.creativeAsset.create({
                data: {
                    product_id: product.id,
                    type: type,
                    content: content
                }
            });

            return { type, content };

        } catch (error) {
            console.error("Gen Failed:", error);
            return null;
        }
    }
}

async function main() {
    // Manual Env Loading
    if (!process.env.GEMINI_API_KEY) {
        // Simple manual parsing again just in case
        const fs = await import('fs');
        const path = await import('path');
        const envPath = path.resolve(process.cwd(), '.env');
        if (fs.existsSync(envPath)) {
            const envConfig = fs.readFileSync(envPath, 'utf-8');
            envConfig.split('\n').forEach(line => {
                const [key, value] = line.split('=');
                if (key && value && !process.env[key.trim()]) process.env[key.trim()] = value.trim();
            });
        }
    }

    const mockDb = {
        creativeAsset: {
            create: async (args: any) => console.log("DB Create called successfully.")
        }
    };

    const agent = new CreativeAgent(mockDb);

    console.log("Testing Generation...");
    await agent.generateCampaign(product);
}

main();
