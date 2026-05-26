/**
 * Response handlers - consistent JSON response shape across all services.
 *
 * Success shape:
 *   { success: true, data: <any>, meta?: {...} }
 * Error shape:
 *   { success: false, error: { code: 'STRING_CODE', message: 'human readable', details?: any } }
 *
 * Usage:
 *   const { success, fail, paginated, asyncHandler, errorHandler } = require('@yourorg/backend-core');
 *
 *   app.get('/users', asyncHandler(async (req, res) => {
 *     const users = await UserService.list();
 *     return success(res, users);
 *   }));
 *
 *   app.use(errorHandler(logger));   // last middleware
 */

/**
 * Send a success response.
 * @param {import('express').Response} res
 * @param {*} data
 * @param {number} [status=200]
 * @param {Object} [meta]
 */
function success(res, data, status = 200, meta) {
  const body = { success: true, data };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

/**
 * Send a paginated response.
 *
 * @param {import('express').Response} res
 * @param {Array} items
 * @param {Object} pagination
 * @param {number} pagination.page
 * @param {number} pagination.pageSize
 * @param {number} pagination.total
 */
function paginated(res, items, { page, pageSize, total }) {
  return success(res, items, 200, {
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  });
}

/**
 * Send a failure response.
 *
 * @param {import('express').Response} res
 * @param {Object} options
 * @param {number} [options.status=400]
 * @param {string} [options.code='ERROR']
 * @param {string} options.message
 * @param {*} [options.details]
 */
function fail(res, { status = 400, code = 'ERROR', message, details }) {
  const body = { success: false, error: { code, message } };
  if (details !== undefined) body.error.details = details;
  return res.status(status).json(body);
}

/**
 * AppError - throwable error class that produces a structured response
 * when caught by the errorHandler middleware.
 */
class AppError extends Error {
  constructor(message, { status = 500, code = 'ERROR', details } = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Wrap an async route handler so thrown errors are forwarded to Express.
 *
 *   app.get('/x', asyncHandler(async (req, res) => { ... }))
 */
function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

/**
 * Centralized error-handler middleware.
 * Mount LAST. Logs the error and returns a consistent JSON response.
 *
 * @param {Object} [logger] - logger with .error(message, meta)
 */
function errorHandler(logger) {
  // eslint-disable-next-line no-unused-vars
  return (err, req, res, next) => {
    const status  = err.status  || err.statusCode || 500;
    const code    = err.code    || (status >= 500 ? 'SERVER_ERROR' : 'ERROR');
    const message = err.message || 'Internal server error';

    if (logger && typeof logger.error === 'function') {
      logger.error(`${req.method} ${req.originalUrl} → ${status} ${message}`, {
        stack: err.stack,
        code,
      });
    }

    const body = { success: false, error: { code, message } };
    if (err.details !== undefined) body.error.details = err.details;
    // Don't leak stack traces in production
    if (process.env.NODE_ENV !== 'production' && status >= 500) {
      body.error.stack = err.stack;
    }
    return res.status(status).json(body);
  };
}

/**
 * 404 handler - mount just before errorHandler.
 */
function notFoundHandler() {
  return (req, res) =>
    fail(res, {
      status: 404,
      code: 'NOT_FOUND',
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    });
}

module.exports = {
  success,
  paginated,
  fail,
  AppError,
  asyncHandler,
  errorHandler,
  notFoundHandler,
};
