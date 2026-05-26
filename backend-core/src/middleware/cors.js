/**
 * CORS middleware - configurable wrapper around the `cors` package.
 *
 * Usage:
 *   const { corsMiddleware } = require('@yourorg/backend-core');
 *   app.use(corsMiddleware({
 *     origins: ['https://app.example.com', 'https://admin.example.com'],
 *     credentials: true,
 *   }));
 */

const cors = require('cors');

/**
 * Build a CORS middleware with sensible defaults.
 *
 * @param {Object} options
 * @param {string[]|string|RegExp[]|Function} [options.origins='*']
 *        Allowed origins. Pass an array of strings/regexes for a whitelist,
 *        or '*' to allow all, or a function for custom logic.
 * @param {string[]} [options.methods=['GET','POST','PUT','PATCH','DELETE','OPTIONS']]
 * @param {string[]} [options.allowedHeaders=['Content-Type','Authorization']]
 * @param {string[]} [options.exposedHeaders=[]]
 * @param {boolean}  [options.credentials=false] - Allow cookies / auth headers
 * @param {number}   [options.maxAge=86400]      - Preflight cache, seconds
 * @returns Express middleware
 */
function corsMiddleware(options = {}) {
  const {
    origins = '*',
    methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders = ['Content-Type', 'Authorization'],
    exposedHeaders = [],
    credentials = false,
    maxAge = 86400,
  } = options;

  let originHandler;
  if (origins === '*' || origins === true) {
    originHandler = true;
  } else if (typeof origins === 'function') {
    originHandler = origins;
  } else if (Array.isArray(origins)) {
    originHandler = (origin, cb) => {
      // No origin header (e.g. server-to-server, curl): allow.
      if (!origin) return cb(null, true);
      const allowed = origins.some((o) =>
        o instanceof RegExp ? o.test(origin) : o === origin
      );
      if (allowed) return cb(null, true);
      return cb(new Error(`CORS: origin '${origin}' not allowed`));
    };
  } else {
    originHandler = origins;
  }

  return cors({
    origin: originHandler,
    methods,
    allowedHeaders,
    exposedHeaders,
    credentials,
    maxAge,
  });
}

module.exports = { corsMiddleware };
