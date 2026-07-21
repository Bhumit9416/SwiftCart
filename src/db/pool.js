const { Pool } = require('pg');
const config = require('../config');

let pool;

function getPool() {
  if (pool) return pool;
  if (!config.databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }

  const needsSsl =
    config.env === 'production' ||
    /render\.com|neon\.tech|supabase\.co|amazonaws\.com|vercel-storage/i.test(
      config.databaseUrl
    );

  pool = new Pool({
    connectionString: config.databaseUrl,
    max: 10,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });

  pool.on('error', (err) => {
    console.error('Unexpected PostgreSQL pool error', err);
  });

  return pool;
}

module.exports = {
  query: (...args) => getPool().query(...args),
  connect: () => getPool().connect(),
  end: () => (pool ? pool.end() : Promise.resolve()),
  get pool() {
    return getPool();
  },
};
