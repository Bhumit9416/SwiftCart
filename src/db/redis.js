const Redis = require('ioredis');
const config = require('../config');

let redis = null;
let redisEnabled = false;

function getRedis() {
  if (!config.redisUrl) return null;
  if (redis) return redis;

  redis = new Redis(config.redisUrl, {
    maxRetriesPerRequest: 1,
    lazyConnect: true,
    enableOfflineQueue: false,
  });

  redis.on('error', (err) => {
    redisEnabled = false;
    console.error('Redis error', err.message);
  });

  return redis;
}

async function connectRedis() {
  if (!config.redisUrl) {
    console.warn('REDIS_URL not set — running without cache');
    return null;
  }

  try {
    const client = getRedis();
    if (client.status === 'ready') {
      redisEnabled = true;
      return client;
    }
    await client.connect();
    redisEnabled = true;
    console.log('Redis connected');
    return client;
  } catch (err) {
    redisEnabled = false;
    console.warn('Redis unavailable — continuing without cache:', err.message);
    return null;
  }
}

async function cacheGet(key) {
  if (!redisEnabled || !redis) return null;
  try {
    const value = await redis.get(key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

async function cacheSet(key, value, ttlSeconds = config.cacheTtlSeconds) {
  if (!redisEnabled || !redis) return;
  try {
    await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // ignore
  }
}

async function cacheDel(...keys) {
  if (!redisEnabled || !redis || !keys.length) return;
  try {
    await redis.del(...keys);
  } catch {
    // ignore
  }
}

async function cacheDelByPattern(pattern) {
  if (!redisEnabled || !redis) return;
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
  get redis() {
    return getRedis();
  },
  connectRedis,
  cacheGet,
  cacheSet,
  cacheDel,
  cacheDelByPattern,
};
