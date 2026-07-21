const express = require('express');
const orderService = require('../services/orderService');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.post('/checkout', async (req, res, next) => {
  try {
    const idempotencyKey = req.headers['idempotency-key'] || req.body.idempotencyKey;
    const order = await orderService.checkout(req.user.id, {
      couponCode: req.body.couponCode,
      shippingAddress: req.body.shippingAddress,
      idempotencyKey,
    });
    res.status(201).json(order);
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    res.json({ items: await orderService.listOrders(req.user.id, req.user.role) });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    res.json(await orderService.getOrder(req.params.id, req.user.id, req.user.role));
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', requireRole('admin'), async (req, res, next) => {
  try {
    res.json(await orderService.updateOrderStatus(req.params.id, req.body.status, req.user.id));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
