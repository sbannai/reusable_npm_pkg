/**
 * JWT authentication utilities.
 *
 * Exports:
 *   signToken(payload, options)    -> string
 *   verifyToken(token, options)    -> decoded payload (throws on invalid)
 *   hashPassword(plain)            -> Promise<string>
 *   comparePassword(plain, hash)   -> Promise<boolean>
 *   authenticate                   -> Express middleware (verifies Bearer token)
 *   authorize(...roles)            -> Express middleware (role guard)
 *
 * Configuration via env vars or explicit options:
 *   JWT_SECRET (required for sign/verify)
 *   JWT_EXPIRES_IN (default '1h')
 */

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

function getSecret(secret) {
  const s = secret || process.env.JWT_SECRET;
  if (!s) {
    throw new Error(
      'JWT secret is required. Pass it as an option or set JWT_SECRET env var.'
    );
  }
  return s;
}

/**
 * Sign a JWT.
 * @param {Object} payload
 * @param {Object} [options]
 * @param {string} [options.secret]     - Defaults to process.env.JWT_SECRET
 * @param {string} [options.expiresIn]  - Defaults to JWT_EXPIRES_IN or '1h'
 * @param {string} [options.issuer]
 * @returns {string} signed JWT
 */
function signToken(payload, options = {}) {
  const secret = getSecret(options.secret);
  const signOpts = {
    expiresIn: options.expiresIn || process.env.JWT_EXPIRES_IN || '1h',
  };
  if (options.issuer) signOpts.issuer = options.issuer;
  return jwt.sign(payload, secret, signOpts);
}

/**
 * Verify a JWT.
 * @returns {Object} decoded payload
 * @throws {Error} on invalid / expired token
 */
function verifyToken(token, options = {}) {
  const secret = getSecret(options.secret);
  return jwt.verify(token, secret, options.verifyOptions || {});
}

/**
 * Hash a plain-text password with bcrypt.
 * @param {string} plain
 * @param {number} [rounds=10]
 * @returns {Promise<string>} bcrypt hash
 */
function hashPassword(plain, rounds = 10) {
  return bcrypt.hash(plain, rounds);
}

/**
 * Compare a plain-text password to a bcrypt hash.
 * @returns {Promise<boolean>}
 */
function comparePassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

/**
 * Express middleware: verify a `Authorization: Bearer <token>` header.
 * Attaches the decoded payload to req.user.
 *
 * @param {Object} [options]
 * @param {string} [options.secret]      - Overrides JWT_SECRET
 * @param {string} [options.tokenHeader='authorization']
 * @returns Express middleware
 */
function authenticate(options = {}) {
  const headerName = (options.tokenHeader || 'authorization').toLowerCase();
  return (req, res, next) => {
    const header = req.headers[headerName] || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      return res.status(401).json({
        success: false,
        error: { code: 'NO_TOKEN', message: 'Authentication required' },
      });
    }
    try {
      req.user = verifyToken(token, { secret: options.secret });
      next();
    } catch (err) {
      return res.status(401).json({
        success: false,
        error: { code: 'INVALID_TOKEN', message: 'Invalid or expired token' },
      });
    }
  };
}

/**
 * Role-based authorization middleware. Use AFTER authenticate().
 *
 *   router.get('/admin', authenticate(), authorize('admin'), handler);
 *   router.get('/staff', authenticate(), authorize('admin', 'manager'), handler);
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'NOT_AUTHENTICATED', message: 'Not authenticated' },
      });
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Insufficient permissions' },
      });
    }
    next();
  };
}

module.exports = {
  signToken,
  verifyToken,
  hashPassword,
  comparePassword,
  authenticate,
  authorize,
};
