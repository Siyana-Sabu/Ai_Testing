// const { GoogleGenerativeAI } = require('@google/generative-ai');
// const { extractJSON } = require('../utils/jsonParser');

// const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// async function generateScenarios(scenario) {

//   try {
//     console.log("🧠 [AI] Generating test scenarios...");
//     console.log("📌 Scenario Input:", scenario);

//     const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

//     const prompt = `
// Generate structured test cases for:

// ${scenario}

// Include:
// - Positive test cases
// - Negative test cases
// - Edge cases

// Each test case must have:
// - name
// - steps
// - expected

// Return ONLY JSON:
// {
//   "testCases": [
//     {
//       "type": "positive|negative|edge",
//       "name": "",
//       "steps": [],
//       "expected": ""
//     }
//   ]
// }
// `;

//     const result = await model.generateContent(prompt);

//     const text = result.response.text();

//     console.log("📥 [AI RAW RESPONSE]:\n", text);

//     // 🔹 Extract JSON safely
//     const parsed = extractJSON(text);

//     console.log("✅ [AI PARSED OUTPUT]:", parsed);

//     return parsed;

//   } catch (error) {

//     console.error("❌ [AI ERROR - Scenario Generation]");
//     console.error("Message:", error.message);

//     // Optional: log full stack
//     console.error(error.stack);

//     // 🔹 Fallback (VERY IMPORTANT)
//     return {
//       testCases: [
//         {
//           name: "Fallback Test Case",
//           steps: ["Open page", "Perform basic action"]
//         }
//       ]
//     };
//   }
// }

// module.exports = { generateScenarios };
const axios = require("axios");
const { extractJSON } = require("../utils/jsonParser");

const OLLAMA_URL = "http://127.0.0.1:11434/api/generate";

async function callOllama(prompt) {
  const res = await axios.post(OLLAMA_URL, {
    model: "llama3",
    prompt,
    stream: false,
    options: {
      temperature: 0.3,
    },
  }, { timeout: 60000 }); // 1 minute timeout to prevent hanging on slow machines

  return res.data.response;
}

async function generateScenarios(scenario, instructions) {
  try {
    console.log("🧠 [AI] Generating test scenarios (Ollama)...");
    console.log("📌 Scenario Input:", scenario);
    if (instructions) console.log("📌 Additional Instructions:", instructions);

    const prompt = `
Generate structured test cases based on the following scenario. 
If the scenario provides a specific list of positive and negative test cases, extract and format ALL of them into the structured JSON. 
If the scenario is a general description, generate a comprehensive set of test cases (Positive, Negative, and Edge cases) that cover the functionality.

Scenario:
${scenario}

${instructions ? `Additional Guidance/Constraints:
${instructions}
` : ''}

Make sure each test case has clear, actionable, granular steps (e.g. "Enter email in the username field", "Click the login button", "Verify dashboard is visible"). Do not combine actions into a single step.

Expected results are MANDATORY and should describe the success criteria clearly.

STRICT RULES:
- Return ONLY valid JSON
- No explanation text
- No markdown
- Extract all test cases provided in the scenario input.

Format:
{
  "testCases": [
    {
      "type": "positive|negative|edge",
      "name": "",
      "steps": ["actionable step 1", "actionable step 2"],
      "expected": ""
    }
  ]
}
`;

    const text = await callOllama(prompt);

    console.log("📥 [AI RAW RESPONSE]:\n", text);

    // safer extraction (Ollama sometimes adds text)
    const parsed = extractJSON(text);

    if (!parsed || !parsed.testCases) {
      throw new Error("Invalid JSON from Ollama");
    }

    console.log("✅ [AI PARSED OUTPUT]:", parsed);

    return parsed;

  } catch (error) {
    console.error("❌ [AI ERROR - Scenario Generation]");
    console.error("Message:", error.message);

    // 🔥 SMART fallback (better than your current one)
    return {
      testCases: [
        {
          type: "positive",
          name: "Valid Login",
          steps: [
            "Enter valid username",
            "Enter valid password",
            "Click login"
          ],
          expected: "User should be redirected to dashboard"
        },
        {
          type: "negative",
          name: "Invalid Password",
          steps: [
            "Enter valid username",
            "Enter wrong password",
            "Click login"
          ],
          expected: "Error message should be displayed"
        },
        {
          type: "edge",
          name: "Empty Fields",
          steps: [
            "Click login"
          ],
          expected: "Validation errors should appear"
        }
      ]
    };
  }
}

module.exports = { generateScenarios };