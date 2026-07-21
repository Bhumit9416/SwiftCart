const app = require('../src/app');
const { assertConfig } = require('../src/config');
const { ensureSchema } = require('../src/db/ensureSchema');
const { connectRedis } = require('../src/db/redis');

let booted;

async function boot() {
  if (!booted) {
    booted = (async () => {
      assertConfig();
      await connectRedis();
      await ensureSchema();
    })();
  }
  return booted;
}

module.exports = async (req, res) => {
  try {
    await boot();
    return app(req, res);
  } catch (err) {
    console.error('API boot failed', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: err.message || 'Server failed to start' }));
  }
};
