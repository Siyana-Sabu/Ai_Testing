const axios = require("axios");
const OLLAMA_URL = "http://127.0.0.1:11434/api/generate";

async function verifyStateWithAI(domSnippet, conditionText) {
  try {
    const prompt = `
You are an expert QA automation engineer.
Analyze the following DOM snippet and determine if the condition "${conditionText}" is met.

DOM Snippet:
---
${domSnippet}
---

Condition to verify: "${conditionText}"

Rules:
1. If the DOM shows elements that strongly imply the condition is met (e.g., "Logout" button, "Dashboard" header, user profile icon for "logged in"), return "PASSED".
2. If the DOM clearly shows the condition is NOT met (e.g., still on the login page, error message visible), return "FAILED".
3. Return ONLY a JSON object.

Format:
{
  "status": "PASSED" | "FAILED",
  "reason": "Brief explanation why"
}
`;

    const res = await axios.post(OLLAMA_URL, {
      model: "llama3",
      prompt,
      stream: false,
      options: { 
        temperature: 0.1,
        num_predict: 200 // Limit output length for speed
      }
    }, { timeout: 60000 }); // 1 minute timeout

    // Simple JSON extraction
    const responseText = res.data.response;
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    
    return { status: "FAILED", reason: "AI response was not valid JSON" };
  } catch (error) {
    console.error("❌ [VerificationAgent ERROR]:", error.message);
    return { status: "FAILED", reason: "AI Verification Error: " + error.message };
  }
}

module.exports = { verifyStateWithAI };
