const axios = require("axios");
const { extractJSON } = require("../utils/jsonParser");

const OLLAMA_URL = "http://127.0.0.1:11434/api/generate";

async function extractSimplifiedDOM(page) {
    return await page.evaluate(() => {
        const interactiveElements = document.querySelectorAll('input, button, a, h1, h2, h3, .alert, .error, .success, span, div');
        let snippets = [];
        interactiveElements.forEach(el => {
            // 🛑 CRITICAL: Only take visible elements and those with relevant content
            if (el.offsetWidth === 0 || el.offsetHeight === 0) return;
            
            const text = (el.textContent || '').trim();
            const hasIdOrClass = el.id || el.className;
            
            if (!text && !hasIdOrClass) return;

            let tag = el.tagName.toLowerCase();
            let id = el.id ? ` id="${el.id}"` : '';
            let classes = el.className ? ` class="${el.className}"` : '';
            let role = el.getAttribute('role') ? ` role="${el.getAttribute('role')}"` : '';
            let content = text.substring(0, 50); // Increased slightly for better context
            
            let html = `<${tag}${id}${classes}${role}>${content}</${tag}>`;
            snippets.push(html);
        });
        
        // Return top 150 elements to keep it manageable for Ollama
        return snippets.slice(0, 150).join('\n');
    });
}

async function healSelector(page, stepText, failedSelector) {
  let attempts = 0;
  let lastSuggested = failedSelector;

  while (attempts < 2) {
    attempts++;
    try {
      console.log(`🚑 [SelfHealingEngine] Attempt ${attempts}: healing step "${stepText}"...`);
      
      const domSnippet = await extractSimplifiedDOM(page);
      
      const prompt = `
You are an expert QA automation engineer.
A test step failed using the selector "${lastSuggested}".
Test Step: "${stepText}"

Current Page DOM Snippet:
---
${domSnippet}
---

Find the correct element in the snippet.
STRICT RULES:
- Return ONLY valid JSON
- ONLY use IDs/Classes/Attributes found in the snippet above.
- DO NOT invent IDs like "#login-button" if they are not in the snippet.

Format:
{
  "healedSelector": "new_selector_here",
  "reason": "explanation"
}
`;

      const res = await axios.post(OLLAMA_URL, {
        model: "llama3",
        prompt,
        stream: false,
        options: { temperature: 0.1 }
      }, { timeout: 60000 });

      const parsed = extractJSON(res.data.response);
      
      if (!parsed || !parsed.healedSelector) {
        throw new Error("Invalid format from Ollama");
      }

      // 🔍 Validate if the selector actually exists on the page
      const exists = await page.evaluate((sel) => {
        try {
          return !!document.querySelector(sel);
        } catch (e) {
          return false;
        }
      }, parsed.healedSelector);

      if (exists) {
        console.log(`🏥 [SelfHealingEngine] Healed and Verified! New Selector: ${parsed.healedSelector}`);
        return parsed.healedSelector;
      } else {
        console.warn(`⚠️ [SelfHealingEngine] AI suggested non-existent selector: ${parsed.healedSelector}. Retrying...`);
        lastSuggested = parsed.healedSelector;
      }

    } catch (error) {
      console.error("❌ [SelfHealingEngine ERROR] Attempt failed:", error.message);
    }
  }

  // 🛡️ Final Safety Heuristic Fallback (If AI fails twice)
  console.log(`🛡️ [SelfHealingEngine] AI failed twice. Using hardcoded safety heuristic for "${stepText}"...`);
  const s = stepText.toLowerCase();
  let fallback = null;
  
  if (s.includes('username') || s.includes('email') || s.includes('login') || s.includes('user')) {
    fallback = 'input[id*="username"], input[name*="username"], input[id*="login"], #username, #email, #login';
  } else if (s.includes('password') || s.includes('pwd') || s.includes('pass')) {
    fallback = 'input[type="password"], input[name*="password"], #password, #pwd';
  } else if (s.includes('click') || s.includes('login') || s.includes('submit') || s.includes('save') || s.includes('update') || s.includes('ok')) {
    fallback = 'button[type="submit"], button:has-text("Login"), button:has-text("Submit"), button:has-text("Save"), .btn-primary, .btn';
  } else if (s.includes('dashboard') || s.includes('success') || s.includes('welcome')) {
    fallback = '.o_main_content, .dashboard, .o_home_menu, :has-text("Dashboard"), :has-text("Welcome")';
  } else if (s.includes('error') || s.includes('invalid') || s.includes('failed')) {
    fallback = '.alert-danger, .error, .o_notification_manager, .text-danger, :has-text("Invalid"), :has-text("Error")';
  }

  if (fallback) {
    const exists = await page.evaluate((sel) => {
      try { return !!document.querySelector(sel); } catch(e) { return false; }
    }, fallback);
    if (exists) return fallback;
  }

  return null; // Could not heal after all attempts
}

module.exports = { healSelector, extractSimplifiedDOM };
