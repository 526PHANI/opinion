const { GoogleGenerativeAI } = require("@google/generative-ai");
require("dotenv").config({ path: "../../.env" });

const key = process.env.GEMINI_API_KEY;
console.log("API Key loaded:", key ? "Yes (" + key.substring(0, 4) + "...)" : "No");

const genAI = new GoogleGenerativeAI(key || "");

async function testModels() {
    const models = ["gemini-1.5-flash", "gemini-pro", "gemini-1.0-pro"];

    for (const modelName of models) {
        try {
            console.log(`Testing ${modelName}...`);
            const model = genAI.getGenerativeModel({ model: modelName });
            await model.generateContent("Hello");
            console.log(`SUCCESS: ${modelName} works!`);
            return;
        } catch (error) {
            console.log(`FAILED: ${modelName} - ${error.message}`);
        }
    }
}

testModels();
