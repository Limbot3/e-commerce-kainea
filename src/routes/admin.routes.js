const express = require('express');
const adminController = require('../controllers/admin.controller');
const { authenticate, authorizeRoles } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(authenticate, authorizeRoles('admin'));

router.get('/overview', adminController.getDashboardOverview);
router.get('/users', adminController.listUsers);

module.exports = router;
