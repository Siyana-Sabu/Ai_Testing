const axios = require("axios");
const { extractJSON } = require("../utils/jsonParser");
const db = require("../utils/db"); // 🔹 Import DB

const OLLAMA_URL = "http://127.0.0.1:11434/api/generate";

// 🔹 Simple global memory cache for the duration of the process
const selectorCache = new Map();

async function getSelector(stepText, domContext = null, currentUrl = null) {
  try {
    const cacheKey = stepText.toLowerCase().trim();
    
    // 1. Check in-memory Cache first (fastest)
    if (selectorCache.has(cacheKey)) {
      const cached = selectorCache.get(cacheKey);
      console.log(`♻️ [SelectorEngine] Memory Cache Hit for: "${stepText}" -> ${cached.selector}`);
      return cached;
    }

    // 2. Check PostgreSQL Database (Persistent Cache)
    let domain = null;
    if (currentUrl) {
      try { domain = new URL(currentUrl).hostname; } catch(e){}
    }
    
    if (domain) {
      const dbRes = await db.query(
        `SELECT selector, action FROM selectors WHERE step_text = $1 AND url_domain = $2`,
        [cacheKey, domain]
      );
      if (dbRes.rows.length > 0) {
        const cached = dbRes.rows[0];
        console.log(`💾 [SelectorEngine] Database Cache Hit for: "${stepText}" -> ${cached.selector}`);
        // Populate memory cache for subsequent steps
        selectorCache.set(cacheKey, cached);
        
        // Update last_used
        db.query(`UPDATE selectors SET last_used = CURRENT_TIMESTAMP WHERE step_text = $1 AND url_domain = $2`, [cacheKey, domain]).catch(e => {});
        return cached;
      }
    }

    // 3. Fallback to AI Generation
    console.log(`🧠 [SelectorEngine] Generating selector for step: "${stepText}"...`);
    
    let prompt = `
You are an expert QA automation engineer.
Based on the following test step, suggest the most likely CSS selector or Playwright selector to interact with the target element.

Test Step: "${stepText}"
`;

    if (domContext) {
      prompt += `
Current Page DOM Snippet:
---
${domContext}
---
Use the DOM to find the PRECISE selector.
`;
    }

    prompt += `
STRICT RULES:
- Return ONLY valid JSON
- No explanation
- No markdown
- Action must be one of: "click", "fill", "verify"
- Use "verify" for checking visibility of elements.
- DO NOT use jQuery-style ":contains()". Use Playwright's "text='...'" or ":has-text('...')" or standard CSS.
- ALWAYS prefer simple ID selectors (e.g., "#username") over complex nested ones if an ID is present.
- ⚠️ IMPORTANT: ONLY use elements found in the "Current Page DOM Snippet". Do not invent or guess IDs (like "#login") if they are not in the snippet.

Format:
{
  "selector": "css_selector_here",
  "action": "click|fill|verify",
  "value": "value_to_fill_if_any"
}
`;

    const res = await axios.post(OLLAMA_URL, {
      model: "llama3",
      prompt,
      stream: false,
      options: { temperature: 0.1 }
    }, { timeout: 60000 });

    const parsed = extractJSON(res.data.response);
    
    if (!parsed || !parsed.selector) {
      throw new Error("Invalid selector format from Ollama");
    }

    // Save to Memory Cache
    selectorCache.set(cacheKey, parsed);

    console.log(`✅ [SelectorEngine] Found: ${parsed.selector} (Action: ${parsed.action})`);
    return parsed;

  } catch (error) {
    console.error("❌ [SelectorEngine ERROR]", error.message);
    
    // Heuristic Fallback
    function guessSelector(step) {
      const s = step.toLowerCase();
      if (s.includes('username') || s.includes('email') || s.includes('login') || s.includes('user')) {
        return { selector: 'input[id*="username"], input[name*="username"], input[id*="login"], #username, #email, #login', action: 'fill' };
      }
      if (s.includes('password') || s.includes('pwd') || s.includes('pass')) {
        return { selector: 'input[type="password"], input[name*="password"], #password, #pwd', action: 'fill' };
      }
      if (s.includes('click') || s.includes('login') || s.includes('submit') || s.includes('button') || s.includes('save') || s.includes('update') || s.includes('ok')) {
        return { selector: 'button[type="submit"], button:has-text("Login"), button:has-text("Submit"), button:has-text("Save"), button:has-text("Update"), button:has-text("OK"), .btn, .btn-primary', action: 'click' };
      }
      return { selector: 'button, input[type="submit"]', action: 'click' };
    }

    return guessSelector(stepText);
  }
}

function clearCache() {
  selectorCache.clear();
  console.log("🧹 [SelectorEngine] In-memory cache cleared for new run.");
}

module.exports = { getSelector, clearCache, selectorCache };

