const { AppError } = require('../utils/response');

function notFoundHandler(req, _res, next) {
  next(new AppError(`Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || 500;
  const code = err.code || 'INTERNAL_SERVER_ERROR';
  const message =
    statusCode === 500 && process.env.NODE_ENV === 'production'
      ? 'Terjadi kesalahan internal pada server.'
      : err.message || 'Terjadi kesalahan pada server.';

  if (statusCode >= 500) {
    // eslint-disable-next-line no-console
    console.error('[API Error]', err);
  }

  return res.status(statusCode).json({
    success: false,
    code,
    message,
    details: err.details || null,
  });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
