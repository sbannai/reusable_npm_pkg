/**
 * Validation middleware - wraps Joi schemas as Express middleware.
 *
 * Usage:
 *   const Joi = require('joi');
 *   const { validate } = require('@yourorg/backend-core');
 *
 *   const createUserSchema = Joi.object({
 *     email:    Joi.string().email().required(),
 *     password: Joi.string().min(8).required(),
 *     name:     Joi.string().min(2).required(),
 *   });
 *
 *   router.post('/users', validate({ body: createUserSchema }), handler);
 *
 * The middleware checks each of `body`, `query`, `params` if a schema is
 * provided. On failure it sends a 400 with all violations.
 *
 * Built-in helpers (re-exports):
 *   email, password, uuid, pagination, requiredString
 */

const Joi = require('joi');

/**
 * Build a validation middleware.
 *
 * @param {Object} schemas
 * @param {Joi.Schema} [schemas.body]
 * @param {Joi.Schema} [schemas.query]
 * @param {Joi.Schema} [schemas.params]
 * @param {Object} [options]
 * @param {boolean} [options.stripUnknown=true]
 */
function validate(schemas, options = {}) {
  const { stripUnknown = true } = options;

  return (req, res, next) => {
    const errors = [];

    for (const key of ['body', 'query', 'params']) {
      const schema = schemas[key];
      if (!schema) continue;
      const { error, value } = schema.validate(req[key], {
        abortEarly: false,
        stripUnknown,
        convert: true,
      });
      if (error) {
        for (const d of error.details) {
          errors.push({
            location: key,
            field: d.path.join('.'),
            message: d.message,
          });
        }
      } else {
        req[key] = value; // coerced + stripped values
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: errors,
        },
      });
    }
    next();
  };
}

/* ------------------------------------------------------------------ *
 * Common schema fragments — drop into your own schemas as needed.    *
 * ------------------------------------------------------------------ */
const schemas = {
  email:    Joi.string().email().lowercase().trim(),
  password: Joi.string().min(8).max(128),
  uuid:     Joi.string().guid({ version: ['uuidv4'] }),
  objectId: Joi.string().pattern(/^[a-f\d]{24}$/i),
  requiredString: (max = 255) => Joi.string().trim().min(1).max(max),
  pagination: Joi.object({
    page:     Joi.number().integer().min(1).default(1),
    pageSize: Joi.number().integer().min(1).max(100).default(20),
    sort:     Joi.string().optional(),
  }),
};

module.exports = { validate, schemas, Joi };
