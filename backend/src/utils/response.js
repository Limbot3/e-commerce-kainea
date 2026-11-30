/**
 * Operational application error carrying HTTP status code and structured metadata.
 */
class AppError extends Error {
  constructor(message, statusCode = 400, code = 'BAD_REQUEST', details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/**
 * Standardized JSON success envelope.
 */
function sendSuccess(res, data = null, message = 'OK', statusCode = 200, extra = {}) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    ...extra,
  });
}

/**
 * Wraps async route controllers and forwards rejected promises to Express error middleware.
 */
function asyncHandler(fn) {
  return function wrappedController(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Converts text to URL-safe kebab-case slug.
 */
function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

module.exports = {
  AppError,
  sendSuccess,
  asyncHandler,
  slugify,
};
