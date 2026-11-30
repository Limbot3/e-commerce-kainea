const paymentService = require('../services/payment.service');
const { sendSuccess, asyncHandler } = require('../utils/response');

const paymentController = {
  createSnapSession: asyncHandler(async (req, res) => {
    const session = await paymentService.createSnapSession(req.params.orderId, req.user);
    return sendSuccess(res, session, 'Sesi pembayaran Snap berhasil dibuat.');
  }),

  simulatePayment: asyncHandler(async (req, res) => {
    const updatedOrder = await paymentService.simulatePaymentAction(
      req.params.orderId,
      req.body,
      req.user
    );
    return sendSuccess(res, updatedOrder, 'Status transaksi pembayaran berhasil diperbarui.');
  }),

  webhook: asyncHandler(async (req, res) => {
    const updatedOrder = await paymentService.handleWebhookNotification(req.body);
    return sendSuccess(res, updatedOrder, 'Notifikasi webhook pembayaran diterima.');
  }),
};

module.exports = paymentController;
