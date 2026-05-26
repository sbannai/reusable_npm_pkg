# @yourorg/backend-core

Shared backend utilities for Node.js / Express services. One install brings
in standardized **logging**, **CORS**, **security headers**, **rate limiting**,
**JWT auth**, **validation**, **response handlers**, **S3 storage**, and
**Swagger/OpenAPI** integration.

Built to eliminate duplicated middleware setup across services and to give
every team the same, opinionated baseline.

---

## Install

```bash
npm install @yourorg/backend-core
```

Peer dependency: `express@^4.17`.

## Quick start

```js
const express = require('express');
const {
  createLogger, requestLogger,
  corsMiddleware, securityMiddleware, rateLimiter,
  authenticate, authorize,
  success, errorHandler, notFoundHandler, asyncHandler,
  validate, Joi,
  setupSwagger,
} = require('@yourorg/backend-core');

const app = express();
const logger = createLogger({ service: 'my-service' });

app.use(securityMiddleware());
app.use(corsMiddleware({ origins: ['https://app.example.com'], credentials: true }));
app.use(express.json());
app.use(requestLogger(logger));
app.use('/api', rateLimiter({ max: 100 }));

setupSwagger(app, { title: 'My API', version: '1.0.0', apis: ['./src/routes/*.js'] });

app.post('/api/users',
  authenticate(), authorize('admin'),
  validate({ body: Joi.object({ email: Joi.string().email().required() }) }),
  asyncHandler(async (req, res) => {
    const user = await db.createUser(req.body);
    return success(res, user, 201);
  })
);

app.use(notFoundHandler());
app.use(errorHandler(logger));

app.listen(3000, () => logger.info('Server ready on :3000'));
```

## What's in the box

| Module | Exports | Purpose |
| --- | --- | --- |
| Logger | `createLogger`, `requestLogger` | Winston-based structured logger + HTTP access log middleware |
| CORS | `corsMiddleware` | Whitelist-friendly CORS wrapper |
| Security | `securityMiddleware`, `rateLimiter` | Helmet + express-rate-limit |
| Auth | `signToken`, `verifyToken`, `hashPassword`, `comparePassword`, `authenticate`, `authorize` | JWT + bcrypt + middleware |
| Response | `success`, `paginated`, `fail`, `AppError`, `asyncHandler`, `errorHandler`, `notFoundHandler` | Consistent `{ success, data | error }` envelope |
| Validation | `validate`, `schemas`, `Joi` | Joi schema middleware |
| Storage | `createS3Client` | AWS SDK v3 wrapper with pre-signed URLs |
| Swagger | `setupSwagger` | OpenAPI 3 spec from JSDoc + Swagger UI |

## Environment variables

| Var | Used by | Required? |
| --- | --- | --- |
| `JWT_SECRET`     | auth | Yes for `signToken`/`verifyToken` unless passed as option |
| `JWT_EXPIRES_IN` | auth | No (default `1h`) |
| `LOG_LEVEL`      | logger | No (default `info`) |
| `NODE_ENV`       | logger, errorHandler | No (default dev; affects format + stack traces) |

## See also

- **`USER_MANUAL.md`** — full module-by-module guide with copy-pasteable examples
- **`CHANGELOG.md`** — release history

## License

MIT
