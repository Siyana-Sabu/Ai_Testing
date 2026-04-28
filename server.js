require('dotenv').config();

process.on('uncaughtException', (err) => {
  console.error('🔥 UNCAUGHT EXCEPTION:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('🔥 UNHANDLED REJECTION:', reason);
});

const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const { runTest } = require('./orchestrator/runTest');
const { generateScenarios } = require('./ai/scenarioGenerator');
const { initLogger } = require('./utils/logger');
const { stopActiveBrowser } = require('./utils/state');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

initLogger(wss);

app.use(express.json());
app.use(express.static('public'));

// Simple request logger (every request)
app.use((req, res, next) => {
  console.log(`\n📥 ${req.method} ${req.url}`);
  next();
});

app.post('/run', async (req, res) => {
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("🚀 RUN API CALLED");

  try {
    await stopActiveBrowser();
    // 🔹 Input log
    console.log("📌 INPUT BODY:");
    console.log(JSON.stringify(req.body, null, 2));

    const { url, scenario, data, instructions } = req.body;

    // 🔹 Validation
    if (!url || !scenario) {
      console.log("❌ Missing required fields");
      return res.status(400).json({
        error: "URL and scenario are required"
      });
    }

    console.log("🌐 URL:", url);
    console.log("🧠 Scenario:", scenario);
    console.log("📝 Instructions:", instructions);
    console.log("📝 Data:", data);

    // 🔹 Run test
    console.log("⚙️ Starting runTest...");
    const result = await runTest(url, scenario, data, instructions);

    // 🔹 Output log
    console.log("✅ RESULT:");
    console.log(JSON.stringify(result, null, 2));

    res.json(result);

  } catch (err) {
    console.log("❌ ERROR OCCURRED:");
    console.error(err);

    res.status(500).json({
      error: err.message,
      stack: err.stack
    });
  }

  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
});

app.post('/summary', async (req, res) => {
  const { generateSummary } = require('./ai/summaryAgent');
  try {
    const { results } = req.body;
    const summary = await generateSummary(results);
    res.json({ summary });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/plan', async (req, res) => {
  try {
    await stopActiveBrowser();
    const { scenario, instructions } = req.body;
    if (!scenario) {
      return res.status(400).json({ error: "Scenario is required" });
    }
    console.log("📝 Generating Plan for:", scenario);
    const aiCases = await generateScenarios(scenario, instructions);
    res.json({ testCases: aiCases.testCases });
  } catch (error) {
    console.error("❌ Plan failed:", error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/stop', async (req, res) => {
  await stopActiveBrowser();
  res.json({ status: 'stopped' });
});

app.post('/run-single', async (req, res) => {
  const { url, testCase, data } = req.body;
  const { execute } = require('./engine/executor');
  try {
    const parsedData = JSON.parse(data);
    // Use the first data object if it's an array, otherwise the object itself
    const dataObj = Array.isArray(parsedData.data) ? parsedData.data[0] : (parsedData.data || parsedData);
    
    // execute expects: url, testCases (array), testData (object)
    const results = await execute(url, [testCase], dataObj);
    res.json(results[0]);
  } catch (err) {
    console.error("❌ ERROR in /run-single:", err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/dashboard', async (req, res) => {
  const db = require('./utils/db');
  try {
    const statsResult = await db.query(`
      SELECT 
        COUNT(*) as total_runs,
        COALESCE(SUM(passed_tests), 0) as total_passed,
        COALESCE(SUM(failed_tests), 0) as total_failed,
        COUNT(DISTINCT url) as unique_urls
      FROM test_runs
    `);
    
    const recentRunsResult = await db.query(`
      SELECT id, url, status, total_tests, passed_tests, failed_tests, created_at 
      FROM test_runs 
      ORDER BY created_at DESC 
    `);
    
    const cachedSelectorsResult = await db.query(`
      SELECT COUNT(*) as cached_count FROM selectors
    `);

    res.json({
      stats: statsResult.rows[0] || {},
      recentRuns: recentRunsResult.rows || [],
      cachedSelectors: cachedSelectorsResult.rows[0]?.cached_count || 0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/regression/scenarios', async (req, res) => {
  const db = require('./utils/db');
  try {
    const result = await db.query(`SELECT * FROM scenarios ORDER BY created_at DESC LIMIT 50`);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

server.listen(3000, () => {
  console.log('🚀 Server running on http://localhost:3000');
});