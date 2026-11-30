const authService = require('../services/auth.service');
const { sendSuccess, asyncHandler } = require('../utils/response');

const authController = {
  register: asyncHandler(async (req, res) => {
    const { token, user } = await authService.register(req.body);
    return sendSuccess(
      res,
      { token, user },
      'Registrasi berhasil.',
      201,
      { token, role: user.role, name: user.name, user }
    );
  }),

  login: asyncHandler(async (req, res) => {
    const { token, user } = await authService.login(req.body);
    return sendSuccess(
      res,
      { token, user },
      'Login berhasil.',
      200,
      { token, role: user.role, name: user.name, user }
    );
  }),

  getProfile: asyncHandler(async (req, res) => {
    const user = await authService.getProfile(req.user.id);
    return sendSuccess(res, user, 'Profil pengguna berhasil dimuat.');
  }),

  updateProfile: asyncHandler(async (req, res) => {
    const user = await authService.updateProfile(req.user.id, req.body);
    return sendSuccess(res, user, 'Profil pengguna berhasil diperbarui.');
  }),
};

module.exports = authController;
