const { Client } = require('pg');

// Basic credentials (no DB specified yet)
const dbConfig = {
  host: 'localhost',
  port: 5432,
  user: 'odoo',
  password: 'odoo'
};

const DB_NAME = 'ai_testing';

async function initDB() {
  let client = new Client(dbConfig);
  try {
    await client.connect();
    
    // Check if DB exists
    const res = await client.query(`SELECT datname FROM pg_catalog.pg_database WHERE datname = '${DB_NAME}'`);
    if (res.rowCount === 0) {
      console.log(`🛠️ Database '${DB_NAME}' not found. Creating it...`);
      await client.query(`CREATE DATABASE "${DB_NAME}"`);
      console.log(`✅ Database '${DB_NAME}' created.`);
    } else {
      console.log(`✅ Database '${DB_NAME}' already exists.`);
    }
  } catch (err) {
    console.error("❌ Error checking/creating database:", err.message);
  } finally {
    await client.end();
  }

  // Now connect to the actual ai_testing database to create tables
  const appClient = new Client({ ...dbConfig, database: DB_NAME });
  try {
    await appClient.connect();
    
    console.log("🛠️ Creating tables if they don't exist...");

    // 1. Selectors Cache Table
    await appClient.query(`
      CREATE TABLE IF NOT EXISTS selectors (
        id SERIAL PRIMARY KEY,
        step_text TEXT NOT NULL,
        url_domain VARCHAR(255),
        selector TEXT NOT NULL,
        action VARCHAR(50),
        success_count INTEGER DEFAULT 1,
        last_used TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(step_text, url_domain)
      );
    `);

    // 2. Test Runs Table
    await appClient.query(`
      CREATE TABLE IF NOT EXISTS test_runs (
        id SERIAL PRIMARY KEY,
        url VARCHAR(255) NOT NULL,
        scenario TEXT NOT NULL,
        status VARCHAR(50),
        total_tests INTEGER DEFAULT 0,
        passed_tests INTEGER DEFAULT 0,
        failed_tests INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 3. Scenarios Table (Regression suites)
    await appClient.query(`
      CREATE TABLE IF NOT EXISTS scenarios (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        scenario_text TEXT NOT NULL,
        test_cases JSONB NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log("✅ All tables created successfully.");

  } catch (err) {
    console.error("❌ Error creating tables:", err.message);
  } finally {
    await appClient.end();
  }
}

initDB();
