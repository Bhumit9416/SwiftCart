const Redis = require('ioredis');
const config = require('../config');

const redis = new Redis(config.redisUrl, {
  maxRetriesPerRequest: 3,
  lazyConnect: true,
});

redis.on('error', (err) => {
  console.error('Redis error', err.message);
});

async function connectRedis() {
  if (redis.status === 'ready' || redis.status === 'connecting') return redis;
  await redis.connect();
  return redis;
}

async function cacheGet(key) {
  try {
    const value = await redis.get(key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

async function cacheSet(key, value, ttlSeconds = config.cacheTtlSeconds) {
  try {
    await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // Cache failures should not break requests
  }
}

async function cacheDel(...keys) {
  try {
    if (keys.length) await redis.del(...keys);
  } catch {
    // ignore
  }
}

async function cacheDelByPattern(pattern) {
  try {
    const stream = redis.scanStream({ match: pattern, count: 100 });
    const pipeline = redis.pipeline();
    let pending = 0;

    await new Promise((resolve, reject) => {
      stream.on('data', (keys) => {
        if (!keys.length) return;
        keys.forEach((key) => {
          pipeline.del(key);
          pending += 1;
        });
      });
      stream.on('end', resolve);
      stream.on('error', reject);
    });

    if (pending) await pipeline.exec();
  } catch {
    // ignore
  }
}

module.exports = {
  redis,
  connectRedis,
  cacheGet,
  cacheSet,
  cacheDel,
  cacheDelByPattern,
};
