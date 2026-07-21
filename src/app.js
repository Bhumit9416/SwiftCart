const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const pool = require('./db/pool');
const { redis } = require('./db/redis');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    const redisOk = redis && redis.status === 'ready' ? 'up' : 'disabled';
    res.json({
      status: 'ok',
      service: 'SwiftCart',
      postgres: 'up',
      redis: redisOk,
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({ status: 'degraded', postgres: 'down' });
  }
});

app.get('/', (req, res) => {
  res.json({
    name: 'SwiftCart API',
    version: '1.0.0',
    docs: {
      health: 'GET /health',
      auth: ['POST /api/auth/register', 'POST /api/auth/login'],
      products: ['GET /api/products', 'GET /api/products/:id', 'GET /api/products/:id/inventory'],
      cart: ['GET /api/cart', 'PUT /api/cart/items', 'DELETE /api/cart/items/:productId'],
      orders: ['POST /api/orders/checkout', 'GET /api/orders', 'GET /api/orders/:id'],
    },
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
