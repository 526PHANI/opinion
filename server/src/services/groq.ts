import Groq from "groq-sdk";
import dotenv from "dotenv";

dotenv.config();

const client = new Groq({ apiKey: process.env.GROQ_API_KEY });

export async function generateTopicContent(category: "movie" | "cricket") {
    const prompt = `
Generate a currently trending ${category} topic for a social opinion platform called OPINON.
Output ONLY valid JSON. Do NOT include markdown.

JSON structure:
{
  "title": "String",
  "description": "String",
  "seeded_comments": ["String", "String", ...],
  "poll_options": ["String", "String", ...]
}

Rules:
• If category = "movie": choose a trending Indian movie. poll_options = ["1", "2", "3", "4", "5"] (for 5-star rating).
• If category = "cricket": choose a recent India match or player debate. poll_options = 2–4 debate options.
• Create 20–30 realistic internet-style comments (funny, angry, sarcastic, one-word, emojis, long detailed opinions).
• Comments should feel like real Indians on social media (use mix of English/Hinglish, casual tone, memes, slang).
• DO NOT include code fences. 
• Output must be clean JSON only.
`;

    try {
        const completion = await client.chat.completions.create({
            model: process.env.GROQ_MODEL || "llama3-70b-8192",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.9
        });

        const text = completion.choices[0].message?.content;
        if (!text) throw new Error("No content generated");

        // Clean up if markdown is present despite instructions
        const cleanText = text.replace(/```json/g, "").replace(/```/g, "").trim();

        return JSON.parse(cleanText);
    } catch (error: any) {
        console.error("Groq Generation Error:", error.message);
        throw new Error("Failed to generate topic content");
    }
}
