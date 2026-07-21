require('dotenv').config();

const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL,
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  cacheTtlSeconds: Number(process.env.CACHE_TTL_SECONDS) || 300,
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  admin: {
    email: process.env.ADMIN_EMAIL || 'admin@swiftcart.dev',
    password: process.env.ADMIN_PASSWORD || 'Admin@12345',
  },
};

if (!config.databaseUrl) {
  throw new Error('DATABASE_URL is required');
}

if (config.env === 'production' && config.jwt.secret === 'dev-only-secret-change-me') {
  throw new Error('Set a strong JWT_SECRET in production');
}

module.exports = config;
