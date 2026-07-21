const express = require('express');
const wishlistService = require('../services/wishlistService');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    res.json({ items: await wishlistService.listWishlist(req.user.id) });
  } catch (err) {
    next(err);
  }
});

router.post('/:productId', async (req, res, next) => {
  try {
    res.status(201).json({ items: await wishlistService.addWishlist(req.user.id, req.params.productId) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:productId', async (req, res, next) => {
  try {
    res.json({ items: await wishlistService.removeWishlist(req.user.id, req.params.productId) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
