import dotenv from "dotenv";
import path from "path";

// Explicitly point to .env file
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const key = process.env.GEMINI_API_KEY;

if (!key) {
    console.error("Error: GEMINI_API_KEY not found in environment variables.");
    process.exit(1);
}

async function listModels() {
    console.log("Checking available models for API Key...");
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`;

    try {
        const response = await fetch(url);
        const data = await response.json();

        if (data.error) {
            console.error("API Error:", data.error);
            return;
        }

        if (!data.models) {
            console.log("No models found. Check your API key permissions.");
            return;
        }

        console.log("\nAvailable Models:");
        data.models.forEach((model: any) => {
            if (model.supportedGenerationMethods?.includes("generateContent")) {
                console.log(`- ${model.name.replace("models/", "")}`);
            }
        });

    } catch (error: any) {
        console.error("Network Error:", error.message);
    }
}

listModels();
