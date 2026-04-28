const { chromium } = require('playwright');
const { getSelector, clearCache, selectorCache } = require('./selectorEngine');
const { healSelector, extractSimplifiedDOM } = require('./selfHealingEngine');
const { broadcast } = require('../utils/logger');
const { setActiveBrowser } = require('../utils/state');

async function execute(url, testCases, testData) {
  // 🔹 Clear cache for new run (crucial to avoid stale selectors from different URLs)
  clearCache();

  const browser = await chromium.launch({ headless: false });
  setActiveBrowser(browser);
  const page = await browser.newPage();

  let results = [];

  for (const test of testCases) {
    broadcast({ event: 'test-start', name: test.name });
    let testResult = {
      type: test.type,
      name: test.name,
      expected: test.expected,
      status: "PASS",
      actual: "Step execution completed",
      stepsExecuted: [] // 🔹 Track individual step results
    };

    try {
      await page.goto(url);
      
      // 🔹 Extract DOM context ONCE per page load to help SelectorEngine
      const domContext = await extractSimplifiedDOM(page);

      for (const step of test.steps) {
        let { selector, action } = await getSelector(step, domContext, url);
        let stepStatus = { step, selector, status: "PASS" };

        try {
          await performAction(page, selector, action, step, testData);
          await saveSelectorToDB(step, selector, action, url);
        } catch (err) {
          console.log(`⚠️ Step failed: "${step}" with selector: "${selector}". Attempting self-healing...`);
          
          // 🤖 AI Verification Fallback (for verification steps)
          if (action === 'verify') {
            console.log(`🧠 [AI-Verification] Selector failed. Asking AI to analyze page state for: "${step}"...`);
            const { verifyStateWithAI } = require('../ai/verificationAgent');
            const domSnippet = await extractSimplifiedDOM(page);
            const aiCheck = await verifyStateWithAI(domSnippet, step);
            
            if (aiCheck.status === 'PASSED') {
              console.log(`✅ [AI-Verification] AI confirmed state matches: "${step}" (Reason: ${aiCheck.reason})`);
              stepStatus.status = "PASS";
              stepStatus.selector = "AI Analysis (Verified)";
              stepStatus.healed = true;
              testResult.stepsExecuted.push(stepStatus);
              continue;
            }
          }

          const healedSelector = await healSelector(page, step, selector);
          
          if (healedSelector) {
            // 🔹 Update cache so we don't fail this step again in the same run
            selectorCache.set(step.toLowerCase().trim(), { selector: healedSelector, action });
            
            await performAction(page, healedSelector, action, step, testData);
            stepStatus.selector = healedSelector;
            stepStatus.healed = true;
            await saveSelectorToDB(step, healedSelector, action, url);
          } else {
            stepStatus.status = "FAIL";
            const manualMsg = `Self-healing failed for step: "${step}". 💡 TIP: Please try to click/interact with this element manually in the browser to continue or check your selector.`;
            stepStatus.error = manualMsg;
            testResult.stepsExecuted.push(stepStatus);
            throw new Error(manualMsg);
          }
        }
        testResult.stepsExecuted.push(stepStatus);
      }

    } catch (err) {
      try {
        await page.screenshot({
          path: `reports/${test.name.replace(/\s/g, '_')}.png`
        });
      } catch (sErr) {}

      testResult.status = "FAIL";
      testResult.actual = err.message;
      testResult.error = err.message;
    }

    // 🔹 Broadcast result incrementally
    results.push(testResult);
    broadcast({ event: 'test-complete', result: testResult });
  }

  await browser.close();
  return results;
}

async function performAction(page, selector, action, step, testData) {
  const loc = page.locator(selector);
  
  if (action === 'fill') {
    const userVal = testData.username || testData.email || testData.mail || testData.login || '';
    const passVal = testData.password || testData.pass || testData.pwd || '';
    const value = step.toLowerCase().includes('password') ? passVal : userVal;
    await loc.fill(value, { timeout: 10000 });
  } else if (action === 'click') {
    await loc.click({ timeout: 10000 });
  } else {
    // Default: verify/wait
    await loc.waitFor({ state: 'visible', timeout: 10000 });
  }
}

async function saveSelectorToDB(step, selector, action, currentUrl) {
  if (selector === "AI Analysis (Verified)") return;
  try {
    const db = require('../utils/db');
    let domain = null;
    try { domain = new URL(currentUrl).hostname; } catch(e){}
    if (!domain) return;

    const cacheKey = step.toLowerCase().trim();
    
    await db.query(`
      INSERT INTO selectors (step_text, url_domain, selector, action, success_count)
      VALUES ($1, $2, $3, $4, 1)
      ON CONFLICT (step_text, url_domain) 
      DO UPDATE SET 
        selector = EXCLUDED.selector,
        action = EXCLUDED.action,
        success_count = selectors.success_count + 1,
        last_used = CURRENT_TIMESTAMP;
    `, [cacheKey, domain, selector, action]);
  } catch (err) {
    console.error("⚠️ Failed to save selector to DB:", err.message);
  }
}

module.exports = { execute };