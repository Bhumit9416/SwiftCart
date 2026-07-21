const express = require('express');
const productService = require('../services/productService');
const reviewService = require('../services/reviewService');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/meta/categories', async (req, res, next) => {
  try {
    res.json({ items: await productService.listCategories() });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    res.json(await productService.listProducts(req.query));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    res.json(await productService.getProduct(req.params.id));
  } catch (err) {
    next(err);
  }
});

router.get('/:id/inventory', async (req, res, next) => {
  try {
    res.json(await productService.getInventory(req.params.id));
  } catch (err) {
    next(err);
  }
});

router.get('/:id/reviews', async (req, res, next) => {
  try {
    res.json({ items: await reviewService.listReviews(req.params.id) });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/reviews', authenticate, async (req, res, next) => {
  try {
    const review = await reviewService.upsertReview(req.user.id, req.params.id, req.body);
    res.status(201).json(review);
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    res.status(201).json(await productService.createProduct(req.body, req.user.id));
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    res.json(await productService.updateProduct(req.params.id, req.body, req.user.id));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    res.json(await productService.softDeleteProduct(req.params.id, req.user.id));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
