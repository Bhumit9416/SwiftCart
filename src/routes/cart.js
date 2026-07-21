const express = require('express');
const cartService = require('../services/cartService');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const cart = await cartService.getCart(req.user.id);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

router.put('/items', async (req, res, next) => {
  try {
    const { productId, quantity } = req.body;
    const cart = await cartService.upsertCartItem(req.user.id, productId, quantity);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

router.delete('/items/:productId', async (req, res, next) => {
  try {
    const cart = await cartService.removeCartItem(req.user.id, req.params.productId);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
