const express = require('express');
const orderService = require('../services/orderService');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.post('/checkout', async (req, res, next) => {
  try {
    const order = await orderService.checkout(req.user.id);
    res.status(201).json(order);
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const orders = await orderService.listOrders(req.user.id, req.user.role);
    res.json({ items: orders });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const order = await orderService.getOrder(req.params.id, req.user.id, req.user.role);
    res.json(order);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
