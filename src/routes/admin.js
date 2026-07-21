const express = require('express');
const adminService = require('../services/adminService');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, requireRole('admin'));

router.get('/dashboard', async (req, res, next) => {
  try {
    res.json(await adminService.getDashboard());
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', async (req, res, next) => {
  try {
    res.json({ items: await adminService.listAuditLogs(req.query) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
