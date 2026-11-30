const orderRepository = require('../repositories/order.repository');
const userRepository = require('../repositories/user.repository');
const productRepository = require('../repositories/product.repository');
const voucherRepository = require('../repositories/voucher.repository');

const adminService = {
  async getDashboardOverview() {
    const [metrics, allOrders, lowStockPool, vouchers] = await Promise.all([
      orderRepository.getDashboardMetrics(),
      orderRepository.findAll(),
      productRepository.findAll({ includeAllStatuses: true }),
      voucherRepository.findAllActive(),
    ]);

    const recentOrders = allOrders.slice(0, 5);
    const lowStockItems = lowStockPool
      .filter((p) => p.status === 'active' && p.stock <= 5)
      .sort((a, b) => a.stock - b.stock);

    return {
      metrics,
      recentOrders,
      lowStockItems,
      vouchers,
    };
  },

  async listUsers() {
    const rows = await userRepository.findAll();
    return rows.map((u) => ({
      ...u,
      id: Number(u.id),
      orderCount: Number(u.orderCount || 0),
      totalSpent: Number(u.totalSpent || 0),
    }));
  },
};

module.exports = adminService;
