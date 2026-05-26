/**
 * Security middleware - Helmet (security headers) + rate limiting.
 *
 * Usage:
 *   const { securityMiddleware, rateLimiter } = require('@yourorg/backend-core');
 *   app.use(securityMiddleware());                    // helmet defaults
 *   app.use('/api', rateLimiter({ max: 100 }));       // 100 req / 15min / IP
 *   app.use('/api/auth/login', rateLimiter({ max: 5, windowMs: 5*60*1000 }));
 */

const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

/**
 * Helmet wrapper for HTTP security headers.
 * @param {Object} [options] - passed through to helmet()
 */
function securityMiddleware(options = {}) {
  return helmet(options);
}

/**
 * Rate-limiting middleware.
 *
 * @param {Object} options
 * @param {number}  [options.windowMs=900000] - Window length in ms (default 15 min)
 * @param {number}  [options.max=100]         - Max requests per window per IP
 * @param {string}  [options.message='Too many requests, please try again later.']
 * @param {boolean} [options.standardHeaders=true]
 * @param {boolean} [options.legacyHeaders=false]
 * @returns Express middleware
 */
function rateLimiter(options = {}) {
  const {
    windowMs = 15 * 60 * 1000,
    max = 100,
    message = 'Too many requests, please try again later.',
    standardHeaders = true,
    legacyHeaders = false,
  } = options;

  return rateLimit({
    windowMs,
    max,
    message: { success: false, error: { code: 'RATE_LIMITED', message } },
    standardHeaders,
    legacyHeaders,
  });
}

module.exports = { securityMiddleware, rateLimiter };
