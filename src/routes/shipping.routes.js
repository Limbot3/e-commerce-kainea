const express = require('express');
const shippingController = require('../controllers/shipping.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { idempotent } = require('../middlewares/idempotency.middleware');

const router = express.Router();

// Public lookup by Order Number (KNA-...) or Courier Tracking Resi (JNE-..., SCP-...)
router.get('/track/:code', shippingController.trackPublic);

// Advance live courier simulation by 1 step (accessible by order owner or admin)
router.post('/:orderId/simulate-step', authenticate, idempotent(), shippingController.simulateStep);

module.exports = router;
