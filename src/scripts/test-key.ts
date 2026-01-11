
import 'dotenv/config';
import { GoogleGenerativeAI } from "@google/generative-ai";

async function main() {
    console.log("🔑 Testing Gemini API Key...");
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
        console.error("❌ No GEMINI_API_KEY found in process.env");
        return;
    }
    console.log(`Key found: ${key.slice(0, 8)}...`);

    try {
        const genAI = new GoogleGenerativeAI(key);
        const model = genAI.getGenerativeModel({ model: "gemini-pro" }); // Standard model
        // Or "gemini-pro"

        const result = await model.generateContent("Hello, are you online?");
        const response = await result.response;
        const text = response.text();
        console.log("✅ API Success! Response:", text);
    } catch (error: any) {
        console.error("❌ API Failed:", error.message);
        if (error.response) {
            console.error("Details:", JSON.stringify(error.response, null, 2));
        }
    }
}

main();
