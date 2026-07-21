const express = require('express');
const couponService = require('../services/couponService');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.post('/preview', async (req, res, next) => {
  try {
    res.json(await couponService.preview(req.body.code, req.body.subtotalCents || 0));
  } catch (err) {
    next(err);
  }
});

router.get('/', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    res.json({ items: await couponService.listCoupons() });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, requireRole('admin'), async (req, res, next) => {
  try {
    res.status(201).json(await couponService.createCoupon(req.body));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
