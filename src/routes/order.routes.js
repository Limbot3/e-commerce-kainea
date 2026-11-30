const express = require('express');
const orderController = require('../controllers/order.controller');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');
const { idempotent } = require('../middlewares/idempotency.middleware');

const router = express.Router();

// Customer order lifecycle endpoints (protected by Idempotency-Key deduplication)
router.post('/checkout', authenticate, idempotent(), orderController.checkout);
router.get('/my-orders', authenticate, orderController.listMyOrders);
router.post('/:id/pay', authenticate, idempotent(), orderController.confirmPayment);
router.post('/:id/confirm-delivery', authenticate, idempotent(), orderController.confirmDelivery);
router.post('/:id/cancel', authenticate, idempotent(), orderController.cancelOrder);

// Admin order fulfillment endpoints
router.get('/', authenticate, authorizeRoles('admin'), orderController.listAllOrdersAdmin);
router.put('/:id/status', authenticate, authorizeRoles('admin'), orderController.updateOrderStatusAdmin);

// Order detail (accessible by order owner or admin)
router.get('/:id', authenticate, orderController.getOrderDetail);

module.exports = router;
