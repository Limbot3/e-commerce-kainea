const { verifyJwt } = require('../utils/crypto');
const { AppError } = require('../utils/response');

/**
 * Verifies Bearer JWT token and attaches decoded principal to `req.user`.
 */
function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next(new AppError('Autentikasi diperlukan. Silakan login terlebih dahulu.', 401, 'UNAUTHORIZED'));
  }

  const token = authHeader.slice(7).trim();
  const payload = verifyJwt(token);
  if (!payload || !payload.sub) {
    return next(new AppError('Sesi tidak valid atau telah berakhir. Silakan login kembali.', 401, 'INVALID_TOKEN'));
  }

  req.user = {
    id: Number(payload.sub),
    email: payload.email,
    role: payload.role,
    name: payload.name,
  };
  return next();
}

/**
 * Role-Based Access Control (RBAC) guard.
 */
function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Autentikasi diperlukan.', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('Akses ditolak. Anda tidak memiliki hak akses untuk fitur ini.', 403, 'FORBIDDEN')
      );
    }
    return next();
  };
}

module.exports = {
  authenticate,
  authorizeRoles,
};
