const axios = require("axios");

const OLLAMA_URL = "http://127.0.0.1:11434/api/generate";

async function callOllama(prompt) {
  const res = await axios.post(OLLAMA_URL, {
    model: "llama3",
    prompt,
    stream: false,
    options: {
      temperature: 0.4 // slightly creative but controlled
    }
  }, { timeout: 60000 });

  return res.data.response;
}

async function generateSummary(results) {
  try {
    console.log("🧠 [AI] Generating summary (Ollama)...");
    console.log("📊 Input Results:", JSON.stringify(results, null, 2));

    const prompt = `
You are a QA expert.

Analyze this test execution result and provide:
1. Summary
2. Key failures (if any)
3. Suggestions

Keep it short, structured, and clear.

Results:
${JSON.stringify(results, null, 2)}
`;

    const text = await callOllama(prompt);

    console.log("📥 [AI SUMMARY RAW]:\n", text);

    // 🔹 Basic validation
    if (!text || text.trim().length === 0) {
      throw new Error("Empty summary from Ollama");
    }

    return text;

  } catch (error) {
    console.error("❌ [AI ERROR - Summary]");
    console.error("Message:", error.message);

    // 🔥 SMART FALLBACK SUMMARY
    const totalRuns = results.length;

    let totalTests = 0;
    let passed = 0;
    let failed = 0;

    results.forEach(item => {
      // Handle both nested results and flat result arrays
      const testCases = Array.isArray(item.results) ? item.results : [item];
      testCases.forEach(test => {
        if (!test.status) return; // Skip if not a test object
        totalTests++;
        if (test.status.toUpperCase().includes("PASS")) passed++;
        else failed++;
      });
    });

    return `
Test Execution Summary:

Total Runs: ${totalRuns}
Total Test Cases: ${totalTests}

Passed: ${passed}
Failed: ${failed}

${failed > 0 ? "Some test cases failed. Review failure scenarios and validate input data." : "All test cases passed successfully."}

Suggestions:
- Verify edge cases
- Ensure proper validation handling
- Improve negative test coverage if needed
`;
  }
}

module.exports = { generateSummary };