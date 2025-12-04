import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function generateWelcomeMessage(name: string, email: string) {
  try {
    // We use a lightweight model for speed
    const model = "gemini-2.5-flash"; 
    
    // Privacy: Only sending first name to AI, avoiding sensitive PII
    const prompt = `
      Generate a warm, one-sentence welcome message for a new user named "${name}" joining an AI English Tutor app called LinguaFlow.
      The tone should be motivating and professional.
      Do not include hashtags.
    `;

    const result = await ai.models.generateContent({
        model,
        contents: prompt
    });

    const text = result.text;
    if (!text) {
        throw new Error("No text generated");
    }
    return text;
  } catch (error) {
    console.error("GenAI Welcome Error:", error);
    return `Welcome back, ${name}! Ready to practice your English?`; // Fallback
  }
}