const orderService = require('../services/order.service');
const { sendSuccess, asyncHandler } = require('../utils/response');

const orderController = {
  checkout: asyncHandler(async (req, res) => {
    const order = await orderService.checkout(req.user.id, req.body);
    return sendSuccess(res, order, 'Pesanan berhasil dibuat.', 201);
  }),

  listMyOrders: asyncHandler(async (req, res) => {
    const orders = await orderService.listMyOrders(req.user.id);
    return sendSuccess(res, orders, 'Riwayat pesanan berhasil dimuat.', 200, {
      count: orders.length,
    });
  }),

  getOrderDetail: asyncHandler(async (req, res) => {
    const order = await orderService.getOrderDetail(req.params.id, req.user);
    return sendSuccess(res, order, 'Detail pesanan berhasil dimuat.');
  }),

  confirmPayment: asyncHandler(async (req, res) => {
    const order = await orderService.confirmPayment(req.params.id, req.user);
    return sendSuccess(res, order, 'Pembayaran berhasil dikonfirmasi.');
  }),

  confirmDelivery: asyncHandler(async (req, res) => {
    const order = await orderService.confirmDeliveryByCustomer(req.params.id, req.user);
    return sendSuccess(res, order, 'Terima kasih! Pesanan telah dikonfirmasi diterima.');
  }),

  cancelOrder: asyncHandler(async (req, res) => {
    const order = await orderService.cancelOrder(req.params.id, req.user);
    return sendSuccess(res, order, 'Pesanan berhasil dibatalkan dan stok telah dikembalikan.');
  }),

  listAllOrdersAdmin: asyncHandler(async (req, res) => {
    const orders = await orderService.listAllOrdersAdmin(req.query);
    return sendSuccess(res, orders, 'Daftar seluruh pesanan berhasil dimuat.', 200, {
      count: orders.length,
    });
  }),

  updateOrderStatusAdmin: asyncHandler(async (req, res) => {
    const order = await orderService.updateOrderStatusAdmin(req.params.id, req.body);
    return sendSuccess(res, order, 'Status pesanan berhasil diperbarui.');
  }),
};

module.exports = orderController;
