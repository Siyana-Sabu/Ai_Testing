// const { GoogleGenerativeAI } = require('@google/generative-ai');
// const { extractJSON } = require('../utils/jsonParser');

// const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// async function parseTestData(text) {

//   try {
//     console.log("🧠 [AI] Parsing test data...");
//     console.log("📌 Raw Input:", text);

//     const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

//     const prompt = `
// Convert the following test data into structured JSON.

// Input:
// ${text}

// Return ONLY JSON:
// {
//   "data": [
//     { "username": "", "password": "" }
//   ]
// }
// `;

//     const result = await model.generateContent(prompt);
//     const response = result.response.text();

//     console.log("📥 [AI RAW DATA RESPONSE]:\n", response);

//     // 🔹 Extract JSON safely
//     const parsed = extractJSON(response);

//     console.log("✅ [AI PARSED DATA]:", parsed);

//     // 🔹 Validation (VERY IMPORTANT)
//     if (!parsed || !Array.isArray(parsed.data)) {
//       throw new Error("Invalid data format from AI");
//     }

//     return parsed;

//   } catch (error) {

//     console.error("❌ [AI ERROR - Data Parsing]");
//     console.error("Message:", error.message);
//     console.error(error.stack);

//     // 🔹 Fallback (VERY IMPORTANT)
//     return {
//       data: [
//         {
//           username: "",
//           password: ""
//         }
//       ]
//     };
//   }
// }

// module.exports = { parseTestData };
const axios = require("axios");
const { extractJSON } = require("../utils/jsonParser");

const OLLAMA_URL = "http://127.0.0.1:11434/api/generate";

async function callOllama(prompt) {
  const res = await axios.post(OLLAMA_URL, {
    model: "llama3",
    prompt,
    stream: false,
    options: {
      temperature: 0.2 // keep deterministic for parsing
    }
  }, { timeout: 60000 });

  return res.data.response;
}

async function parseTestData(text) {
  try {
    console.log("🧠 [AI] Parsing test data (Ollama)...");
    console.log("📌 Raw Input:", text);

    const prompt = `
Extract username and password from the given input.

Input:
${text}

STRICT RULES:
- Return ONLY valid JSON
- No explanation
- No extra text

Format:
{
  "data": [
    { "username": "", "password": "" }
  ]
}
`;

    const response = await callOllama(prompt);

    console.log("📥 [AI RAW DATA RESPONSE]:\n", response);

    // 🔹 Extract JSON safely
    const parsed = extractJSON(response);

    console.log("✅ [AI PARSED DATA]:", parsed);

    // 🔹 Validation (VERY IMPORTANT)
    if (!parsed || !Array.isArray(parsed.data)) {
      throw new Error("Invalid data format from Ollama");
    }

    return parsed;

  } catch (error) {
    console.error("❌ [AI ERROR - Data Parsing]");
    console.error("Message:", error.message);

    // 🔥 SMART FALLBACK (not empty anymore)
    const usernameMatch = text.match(/username\s*(is)?\s*([^\s]+)/i);
    const passwordMatch = text.match(/password\s*(is)?\s*([^\s]+)/i);

    return {
      data: [
        {
          username: usernameMatch ? usernameMatch[2] : "testuser@example.com",
          password: passwordMatch ? passwordMatch[2] : "Test@123"
        }
      ]
    };
  }
}

module.exports = { parseTestData };