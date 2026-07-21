const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const pinoHttp = require('pino-http');
const swaggerUi = require('swagger-ui-express');

const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const wishlistRoutes = require('./routes/wishlist');
const couponRoutes = require('./routes/coupons');
const adminRoutes = require('./routes/admin');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { requestContext } = require('./middleware/requestContext');
const pool = require('./db/pool');
const { redis } = require('./db/redis');
const logger = require('./utils/logger');
const openapi = require('./docs/openapi.json');

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(requestContext);
app.use(
  pinoHttp({
    logger,
    customProps: (req) => ({ requestId: req.requestId }),
  })
);
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 400,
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
      version: '2.0.0',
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
    version: '2.0.0',
    docs: '/api/docs',
    modules: [
      'auth (JWT + refresh)',
      'catalog (filters/sort/categories)',
      'cart',
      'checkout (transactional + coupons + idempotency + payments)',
      'reviews',
      'wishlist',
      'admin analytics + audit logs',
    ],
  });
});

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'SwiftCart API' }));
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
