const app = require('./app');
const config = require('./config');
const { connectRedis } = require('./db/redis');

async function start() {
  await connectRedis();
  app.listen(config.port, () => {
    console.log(`SwiftCart API listening on port ${config.port} (${config.env})`);
  });
}

start().catch((err) => {
  console.error('Failed to start server', err);
  process.exit(1);
});
