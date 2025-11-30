const https = require('https');
const fs = require('fs');
const path = require('path');

// Load .env manually to avoid dependency issues
const envPath = path.resolve(__dirname, '../../.env');
let key = '';
try {
    const envContent = fs.readFileSync(envPath, 'utf8');
    const match = envContent.match(/GEMINI_API_KEY=(.*)/);
    if (match) {
        key = match[1].trim().replace(/["']/g, ''); // Remove quotes
    }
} catch (e) {
    console.error("Could not read .env file");
}

console.log("API Key found:", key ? "Yes (" + key.substring(0, 5) + "...)" : "No");

if (!key) {
    console.error("Please check server/.env file");
    process.exit(1);
}

const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`;

https.get(url, (res) => {
    let data = '';
    res.on('data', (chunk) => data += chunk);
    res.on('end', () => {
        try {
            const json = JSON.parse(data);
            if (json.error) {
                console.error("API Error:", json.error.message);
            } else if (json.models) {
                console.log("\n--- AVAILABLE MODELS ---");
                json.models.forEach(m => {
                    if (m.supportedGenerationMethods.includes("generateContent")) {
                        console.log(m.name.replace("models/", ""));
                    }
                });
                console.log("------------------------\n");
            } else {
                console.log("No models found or unexpected response:", json);
            }
        } catch (e) {
            console.error("Failed to parse response:", data);
        }
    });
}).on('error', (e) => {
    console.error("Network error:", e.message);
});
