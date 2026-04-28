const { generateScenarios } = require('../ai/scenarioGenerator');
const { parseTestData } = require('../ai/dataParser');
const { execute } = require('../engine/executor');
const { generateSummary } = require('../ai/summaryAgent');
const { broadcast } = require('../utils/logger');

async function runTest(url, scenario, dataText, instructions) {

  // 1. AI → scenarios
  const aiCases = await generateScenarios(scenario, instructions);
  broadcast({ event: 'scenarios-generated', testCases: aiCases.testCases });

  // 2. AI → parse test data
  const parsedData = await parseTestData(dataText);

  // 3. Execute for each dataset
  let allResults = [];

  for (const data of parsedData.data) {
    const results = await execute(url, aiCases.testCases, data);
    allResults.push({ data, results });
  }

  // 4. Save to DB
  try {
    const db = require('../utils/db');
    let totalTests = 0, passedTests = 0, failedTests = 0;
    
    for (const dr of allResults) {
      for (const r of dr.results) {
        totalTests++;
        if (r.status === 'PASS') passedTests++;
        else failedTests++;
      }
    }
    const overallStatus = failedTests > 0 ? 'FAIL' : 'PASS';

    // Save run stats
    await db.query(`
      INSERT INTO test_runs (url, scenario, status, total_tests, passed_tests, failed_tests)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [url, scenario.substring(0, 1000), overallStatus, totalTests, passedTests, failedTests]);

    // Save scenario for regression testing
    if (aiCases && aiCases.testCases && aiCases.testCases.length > 0) {
      const scenarioName = scenario.substring(0, 50) + "...";
      await db.query(`
        INSERT INTO scenarios (name, scenario_text, test_cases, url)
        VALUES ($1, $2, $3, $4)
      `, [scenarioName, scenario, JSON.stringify(aiCases.testCases), url]);
    }
  } catch (err) {
    console.error("⚠️ Failed to save to DB:", err.message);
  }

  return {
    testCases: aiCases.testCases,
    parsedData,
    results: allResults
  };
}

module.exports = { runTest };