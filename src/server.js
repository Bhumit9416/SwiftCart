const app = require('./app');
const config = require('./config');
const { assertConfig } = require('./config');
const { connectRedis } = require('./db/redis');
const { ensureSchema } = require('./db/ensureSchema');

async function start() {
  assertConfig();
  await connectRedis();
  if (process.env.RUN_MIGRATE_ON_START === 'true') {
    await ensureSchema();
  }
  app.listen(config.port, () => {
    console.log(`SwiftCart API listening on port ${config.port} (${config.env})`);
  });
}

start().catch((err) => {
  console.error('Failed to start server', err);
  process.exit(1);
});
