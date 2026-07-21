const { seedIfEmpty } = require('./ensureSchema');
const pool = require('./pool');
const schemaSql = require('./schema.sql');
const config = require('../config');

async function seed() {
  try {
    await pool.query(schemaSql);
    await seedIfEmpty();
    console.log('Seed completed');
    console.log(`Admin login: ${config.admin.email} / ${config.admin.password}`);
  } catch (err) {
    console.error('Seed failed', err);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

seed();
