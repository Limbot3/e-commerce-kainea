const shippingService = require('../services/shipping.service');
const { sendSuccess, asyncHandler } = require('../utils/response');

const shippingController = {
  trackPublic: asyncHandler(async (req, res) => {
    const result = await shippingService.trackByCode(req.params.code);
    return sendSuccess(res, result, 'Informasi pelacakan pengiriman berhasil dimuat.');
  }),

  simulateStep: asyncHandler(async (req, res) => {
    const result = await shippingService.simulateNextStep(req.params.orderId, req.user);
    return sendSuccess(res, result, 'Tahap pengiriman berhasil dimajukan.');
  }),
};

module.exports = shippingController;
