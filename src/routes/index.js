const express = require('express');
const db = require('../config/database');
const authRoutes = require('./auth.routes');
const productRoutes = require('./product.routes');
const orderRoutes = require('./order.routes');
const paymentRoutes = require('./payment.routes');
const shippingRoutes = require('./shipping.routes');
const adminRoutes = require('./admin.routes');
const productController = require('../controllers/product.controller');
const adminController = require('../controllers/admin.controller');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    service: 'KAINÈA E-Commerce API',
    version: '2.0.0',
    databaseDriver: db.driver,
    timestamp: new Date().toISOString(),
  });
});

router.get('/categories', productController.listCategories);
router.get('/vouchers', productController.listVouchers);
router.post('/vouchers/validate', productController.validateVoucher);

router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/orders', orderRoutes);
router.use('/payments', paymentRoutes);
router.use('/shipping', shippingRoutes);
router.use('/admin', adminRoutes);

// Backward-compatible alias for admin user listing
router.get('/users', authenticate, authorizeRoles('admin'), adminController.listUsers);

module.exports = router;
