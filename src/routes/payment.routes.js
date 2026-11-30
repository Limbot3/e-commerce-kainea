const express = require('express');
const paymentController = require('../controllers/payment.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { idempotent } = require('../middlewares/idempotency.middleware');

const router = express.Router();

// Server-to-server Payment Gateway Webhook (verified by SHA-512 signature_key + idempotent)
router.post('/webhook', idempotent({ scope: 'webhook' }), paymentController.webhook);

// Authenticated customer Snap session & simulator triggers
router.post('/snap/:orderId', authenticate, idempotent(), paymentController.createSnapSession);
router.post('/simulate/:orderId', authenticate, idempotent(), paymentController.simulatePayment);

module.exports = router;
