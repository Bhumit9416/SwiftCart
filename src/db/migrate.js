const pool = require('./pool');
const schemaSql = require('./schema.sql');

async function migrate() {
  const client = await pool.connect();
  try {
    // Enum ALTER TYPE ... ADD VALUE cannot always run inside a transaction
    await client.query(schemaSql);
    console.log('Migration completed');
  } catch (err) {
    console.error('Migration failed', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate();
