import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";
import path from "path";

// Explicitly point to .env file
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const key = process.env.GEMINI_API_KEY;
console.log("API Key loaded:", key ? "Yes (" + key.substring(0, 4) + "...)" : "No");

const genAI = new GoogleGenerativeAI(key || "");

async function testModels() {
    const models = ["gemini-1.5-flash", "gemini-pro", "gemini-1.0-pro", "gemini-1.5-pro"];

    for (const modelName of models) {
        try {
            console.log(`Testing ${modelName}...`);
            const model = genAI.getGenerativeModel({ model: modelName });
            await model.generateContent("Hello");
            console.log(`SUCCESS: ${modelName} works!`);
            return; // Found a working one
        } catch (error: any) {
            console.log(`FAILED: ${modelName} - ${error.message}`);
        }
    }
    console.log("All models failed.");
}

testModels();
