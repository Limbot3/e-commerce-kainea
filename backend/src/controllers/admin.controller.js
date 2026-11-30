const adminService = require('../services/admin.service');
const { sendSuccess, asyncHandler } = require('../utils/response');

const adminController = {
  getDashboardOverview: asyncHandler(async (_req, res) => {
    const overview = await adminService.getDashboardOverview();
    return sendSuccess(res, overview, 'Ringkasan dashboard admin berhasil dimuat.');
  }),

  listUsers: asyncHandler(async (_req, res) => {
    const users = await adminService.listUsers();
    return sendSuccess(res, users, 'Daftar pengguna berhasil dimuat.', 200, {
      count: users.length,
    });
  }),
};

module.exports = adminController;
