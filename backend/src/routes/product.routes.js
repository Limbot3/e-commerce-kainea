const express = require('express');
const productController = require('../controllers/product.controller');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');
const { idempotent } = require('../middlewares/idempotency.middleware');

const router = express.Router();

// Public storefront endpoints
router.get('/', productController.listPublicProducts);

// Admin catalog endpoints (placed before /:identifier so '/all' is matched explicitly)
router.get('/all', authenticate, authorizeRoles('admin'), productController.listAdminProducts);
router.post('/', authenticate, authorizeRoles('admin'), idempotent(), productController.createProduct);
router.put('/:id', authenticate, authorizeRoles('admin'), productController.updateProduct);
router.delete('/:id', authenticate, authorizeRoles('admin'), productController.deleteProduct);

// Public product detail by numeric ID, slug, or SKU
router.get('/:identifier', productController.getProductDetail);

module.exports = router;
