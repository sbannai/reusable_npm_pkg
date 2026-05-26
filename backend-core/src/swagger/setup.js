/**
 * Swagger / OpenAPI integration.
 *
 * Auto-generates an OpenAPI 3 spec from JSDoc-style annotations in your
 * route files, and serves it at a configurable path along with Swagger UI.
 *
 * Usage:
 *   const { setupSwagger } = require('@yourorg/backend-core');
 *
 *   setupSwagger(app, {
 *     title: 'User Service API',
 *     version: '1.0.0',
 *     description: 'User management service',
 *     servers: [{ url: 'http://localhost:5000', description: 'Local' }],
 *     apis: ['./src/routes/*.js'],   // glob for JSDoc-annotated files
 *     path: '/api-docs',             // where Swagger UI is served
 *   });
 *
 * Then annotate routes:
 *
 *   / **
 *    * @swagger
 *    * /users:
 *    *   get:
 *    *     summary: List users
 *    *     tags: [Users]
 *    *     responses:
 *    *       200:
 *    *         description: OK
 *    * /
 *   router.get('/users', handler);
 */

const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

/**
 * @param {import('express').Express} app
 * @param {Object} options
 * @param {string} options.title
 * @param {string} options.version
 * @param {string} [options.description]
 * @param {Array}  [options.servers=[{url:'http://localhost:3000'}]]
 * @param {string[]} [options.apis=['./src/routes/*.js']] - glob patterns to scan for JSDoc comments
 * @param {string} [options.path='/api-docs']             - where Swagger UI is served
 * @param {Object} [options.securitySchemes]              - extra security schemes
 * @returns {Object} the generated spec (also accessible at <path>.json)
 */
function setupSwagger(app, options) {
  if (!options || !options.title || !options.version) {
    throw new Error('setupSwagger requires at least { title, version }');
  }

  const {
    title,
    version,
    description = '',
    servers = [{ url: 'http://localhost:3000', description: 'Local' }],
    apis = ['./src/routes/*.js'],
    path = '/api-docs',
    securitySchemes,
  } = options;

  const spec = swaggerJsdoc({
    definition: {
      openapi: '3.0.0',
      info: { title, version, description },
      servers,
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT',
          },
          ...(securitySchemes || {}),
        },
      },
      security: [{ bearerAuth: [] }],
    },
    apis,
  });

  app.use(path, swaggerUi.serve, swaggerUi.setup(spec, { explorer: true }));

  // Raw spec at e.g. /api-docs.json — handy for codegen clients
  app.get(`${path}.json`, (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.send(spec);
  });

  return spec;
}

module.exports = { setupSwagger };
