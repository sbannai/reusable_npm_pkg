/**
 * @yourorg/backend-core
 *
 * Single entry point — re-exports every public utility.
 */

// Logger
const { createLogger, requestLogger } = require('./utils/logger');

// Middleware
const { corsMiddleware } = require('./middleware/cors');
const { securityMiddleware, rateLimiter } = require('./middleware/security');

// Auth
const {
  signToken,
  verifyToken,
  hashPassword,
  comparePassword,
  authenticate,
  authorize,
} = require('./auth/jwt');

// Response
const {
  success,
  paginated,
  fail,
  AppError,
  asyncHandler,
  errorHandler,
  notFoundHandler,
} = require('./response/handlers');

// Validation
const { validate, schemas, Joi } = require('./validators/validate');

// Storage
const { createS3Client } = require('./storage/s3');

// Swagger
const { setupSwagger } = require('./swagger/setup');

module.exports = {
  // Logger
  createLogger,
  requestLogger,
  // Middleware
  corsMiddleware,
  securityMiddleware,
  rateLimiter,
  // Auth
  signToken,
  verifyToken,
  hashPassword,
  comparePassword,
  authenticate,
  authorize,
  // Response
  success,
  paginated,
  fail,
  AppError,
  asyncHandler,
  errorHandler,
  notFoundHandler,
  // Validation
  validate,
  schemas,
  Joi,
  // Storage
  createS3Client,
  // Swagger
  setupSwagger,
};
