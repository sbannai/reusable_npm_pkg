/**
 * Logger module - Winston-based logger with consistent formatting.
 *
 * Usage:
 *   const { createLogger } = require('@yourorg/backend-core');
 *   const logger = createLogger({ service: 'user-service', level: 'info' });
 *   logger.info('User created', { userId: 123 });
 */

const winston = require('winston');

/**
 * Create a configured Winston logger.
 *
 * @param {Object} options
 * @param {string} [options.service='app']  - Service name (added to every log)
 * @param {string} [options.level='info']   - Log level (error, warn, info, http, verbose, debug, silly)
 * @param {string} [options.logFile]        - Optional file path; if set, logs are also written here
 * @param {boolean} [options.json=false]    - Output JSON instead of pretty text (recommended for production)
 * @returns {winston.Logger}
 */
function createLogger(options = {}) {
  const {
    service = 'app',
    level = process.env.LOG_LEVEL || 'info',
    logFile,
    json = process.env.NODE_ENV === 'production',
  } = options;

  const formats = [
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
  ];

  if (json) {
    formats.push(winston.format.json());
  } else {
    formats.push(
      winston.format.colorize(),
      winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
        const metaStr = Object.keys(meta).length && meta.service !== service
          ? ` ${JSON.stringify(meta)}`
          : '';
        return `${timestamp} [${service}] ${level}: ${stack || message}${metaStr}`;
      })
    );
  }

  const transports = [new winston.transports.Console()];
  if (logFile) {
    transports.push(
      new winston.transports.File({
        filename: logFile,
        maxsize: 10 * 1024 * 1024, // 10MB
        maxFiles: 5,
      })
    );
  }

  return winston.createLogger({
    level,
    defaultMeta: { service },
    format: winston.format.combine(...formats),
    transports,
  });
}

/**
 * Express middleware that logs every incoming request.
 *
 * @param {winston.Logger} logger
 * @returns Express middleware
 */
function requestLogger(logger) {
  return (req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      logger.http(`${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`, {
        method: req.method,
        url: req.originalUrl,
        status: res.statusCode,
        duration,
        ip: req.ip,
      });
    });
    next();
  };
}

module.exports = { createLogger, requestLogger };
