# @yourorg/backend-core — User Manual

Version 1.0.0

A complete, module-by-module guide to using the shared backend utilities.
Each section explains **what the module does**, **how to configure it**, and
**how to use it** with copy-pasteable examples.

---

## Table of Contents

1. [Installation](#1-installation)
2. [Logger](#2-logger)
3. [CORS Middleware](#3-cors-middleware)
4. [Security Middleware](#4-security-middleware)
5. [JWT Authentication](#5-jwt-authentication)
6. [Response Handlers](#6-response-handlers)
7. [Validation Middleware](#7-validation-middleware)
8. [AWS S3 Utilities](#8-aws-s3-utilities)
9. [Swagger / OpenAPI](#9-swagger--openapi)
10. [Putting It All Together](#10-putting-it-all-together)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Installation

```bash
npm install @yourorg/backend-core
```

If your organization hosts a private npm registry, configure `.npmrc`:

```
@yourorg:registry=https://npm.yourorg.com/
//npm.yourorg.com/:_authToken=${NPM_TOKEN}
```

Peer dependency required by your project:

```bash
npm install express
```

Import the pieces you need:

```js
const {
  createLogger,
  corsMiddleware,
  authenticate,
  // ...
} = require('@yourorg/backend-core');
```

---

## 2. Logger

A Winston-based logger with consistent formatting, service tagging, and an
optional file destination.

### Create a logger

```js
const { createLogger } = require('@yourorg/backend-core');

const logger = createLogger({
  service: 'user-service',          // tag every log with this name
  level:   'info',                  // error | warn | info | http | verbose | debug
  logFile: './logs/app.log',        // optional; rotates at 10MB × 5 files
  json:    process.env.NODE_ENV === 'production',
});

logger.info('Server started', { port: 3000 });
logger.error('DB connection failed', { code: err.code });
```

### Request logging middleware

Logs every HTTP request with method, URL, status, and duration:

```js
const { requestLogger } = require('@yourorg/backend-core');
app.use(requestLogger(logger));
```

### Log levels (lowest → highest verbosity)

`error` > `warn` > `info` > `http` > `verbose` > `debug` > `silly`

Setting `level: 'info'` shows error/warn/info; everything below is silent.

### Production tips

- Set `json: true` in production so logs are machine-parseable.
- Set `NODE_ENV=production` to enable the JSON default automatically.
- Pipe stdout to a log aggregator (CloudWatch, Datadog, ELK, etc.).

---

## 3. CORS Middleware

Pre-configured CORS with a whitelist-friendly API.

### Allow specific origins

```js
const { corsMiddleware } = require('@yourorg/backend-core');

app.use(corsMiddleware({
  origins: [
    'https://app.example.com',
    'https://admin.example.com',
    /\.example\.com$/,            // regexes are supported
  ],
  credentials: true,              // allow cookies / Authorization header
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
}));
```

### Open to all origins (development only)

```js
app.use(corsMiddleware({ origins: '*' }));
```

### Custom origin logic

```js
app.use(corsMiddleware({
  origins: (origin, cb) => {
    if (!origin) return cb(null, true);
    db.isOriginAllowed(origin).then((ok) => cb(null, ok));
  },
}));
```

### Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `origins` | string \| string[] \| RegExp[] \| Function | `'*'` | Whitelist or `'*'` or custom function |
| `methods` | string[] | `['GET','POST','PUT','PATCH','DELETE','OPTIONS']` | Allowed methods |
| `allowedHeaders` | string[] | `['Content-Type','Authorization']` | Request headers clients may send |
| `exposedHeaders` | string[] | `[]` | Response headers clients may read |
| `credentials` | boolean | `false` | Allow cookies / auth headers |
| `maxAge` | number | `86400` | Preflight cache (seconds) |

---

## 4. Security Middleware

Helmet (security headers) + IP-based rate limiting.

### Helmet

```js
const { securityMiddleware } = require('@yourorg/backend-core');
app.use(securityMiddleware());

// To tweak helmet settings:
app.use(securityMiddleware({
  contentSecurityPolicy: false,    // disable if it conflicts with your CDN setup
  crossOriginEmbedderPolicy: false,
}));
```

### Rate limiting

Apply broadly + add tighter limits to sensitive routes:

```js
const { rateLimiter } = require('@yourorg/backend-core');

// 100 requests / 15 minutes / IP across the whole API
app.use('/api', rateLimiter({ max: 100 }));

// 5 login attempts / 5 minutes / IP
app.use('/api/auth/login', rateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 5,
  message: 'Too many login attempts. Please wait 5 minutes.',
}));
```

Response when limited:

```json
{
  "success": false,
  "error": { "code": "RATE_LIMITED", "message": "Too many requests, please try again later." }
}
```

---

## 5. JWT Authentication

### Issuing tokens

Set `JWT_SECRET` in your environment first (`.env`):

```
JWT_SECRET=a_long_random_string_at_least_32_bytes
JWT_EXPIRES_IN=8h
```

Then:

```js
const { signToken, hashPassword, comparePassword } = require('@yourorg/backend-core');

// Login route
app.post('/auth/login', asyncHandler(async (req, res) => {
  const user = await db.findUserByEmail(req.body.email);
  if (!user) return fail(res, { status: 401, code: 'INVALID_CREDENTIALS', message: 'Invalid login' });

  const ok = await comparePassword(req.body.password, user.password_hash);
  if (!ok) return fail(res, { status: 401, code: 'INVALID_CREDENTIALS', message: 'Invalid login' });

  const token = signToken({ id: user.id, role: user.role });
  return success(res, { token, user: { id: user.id, email: user.email, role: user.role } });
}));

// Registration helper
const hashed = await hashPassword('plain-text-password', 12);  // cost 12
await db.createUser({ email, password_hash: hashed });
```

### Protecting routes

```js
const { authenticate, authorize } = require('@yourorg/backend-core');

// Any authenticated user
app.get('/me', authenticate(), (req, res) => success(res, req.user));

// Admin-only
app.delete('/users/:id',
  authenticate(),
  authorize('admin'),
  asyncHandler(async (req, res) => { /* ... */ })
);

// Multiple allowed roles
app.get('/reports',
  authenticate(),
  authorize('admin', 'manager', 'auditor'),
  handler
);
```

The middleware verifies `Authorization: Bearer <token>` and puts the decoded
payload on `req.user`.

### Verify a token manually

```js
const { verifyToken } = require('@yourorg/backend-core');

try {
  const payload = verifyToken(someToken);
  console.log(payload.id, payload.role);
} catch (err) {
  // expired or invalid
}
```

### Failure responses

| Cause | Status | Code |
| --- | --- | --- |
| Missing token | 401 | `NO_TOKEN` |
| Invalid or expired token | 401 | `INVALID_TOKEN` |
| Authenticated but wrong role | 403 | `FORBIDDEN` |

---

## 6. Response Handlers

Standardized response envelopes so every service speaks the same shape.

### Success

```js
const { success } = require('@yourorg/backend-core');

return success(res, { id: 1, name: 'Alice' });
// → 200 { "success": true, "data": { "id": 1, "name": "Alice" } }

return success(res, created, 201);
// → 201 { "success": true, "data": <created> }
```

### Paginated lists

```js
const { paginated } = require('@yourorg/backend-core');

return paginated(res, users, { page: 1, pageSize: 20, total: 137 });
// → 200 {
//     "success": true,
//     "data": [...],
//     "meta": { "pagination": { "page": 1, "pageSize": 20, "total": 137, "totalPages": 7 } }
//   }
```

### Failure

```js
const { fail } = require('@yourorg/backend-core');

return fail(res, {
  status: 404,
  code: 'USER_NOT_FOUND',
  message: 'No user with that ID',
});
```

### Throwable AppError

Use inside an `asyncHandler` to let the central errorHandler format the response:

```js
const { AppError, asyncHandler } = require('@yourorg/backend-core');

app.get('/users/:id', asyncHandler(async (req, res) => {
  const user = await db.findUser(req.params.id);
  if (!user) {
    throw new AppError('User not found', { status: 404, code: 'USER_NOT_FOUND' });
  }
  return success(res, user);
}));
```

### Final middleware stack

Always mount in this order at the bottom of your app:

```js
const { notFoundHandler, errorHandler } = require('@yourorg/backend-core');

// ... all your routes ...

app.use(notFoundHandler());
app.use(errorHandler(logger));   // pass your logger to capture stack traces
```

The error handler:
- Logs the full stack via your logger
- Returns a clean JSON error
- Includes the stack only in non-production environments

---

## 7. Validation Middleware

Joi-based request validation that runs before your handler.

### Define schemas inline

```js
const { validate, Joi } = require('@yourorg/backend-core');

const createUserSchema = Joi.object({
  email:    Joi.string().email().required(),
  password: Joi.string().min(8).required(),
  name:     Joi.string().trim().min(1).max(100).required(),
  role:     Joi.string().valid('user', 'admin').default('user'),
});

app.post('/users',
  validate({ body: createUserSchema }),
  asyncHandler(handler)
);
```

### Validate query + params too

```js
app.get('/users/:id',
  validate({
    params: Joi.object({ id: Joi.string().guid().required() }),
    query:  Joi.object({
      include: Joi.string().valid('profile', 'posts').optional(),
    }),
  }),
  handler
);
```

### Built-in fragments

```js
const { schemas } = require('@yourorg/backend-core');

const listQuerySchema = Joi.object({
  ...schemas.pagination.describe().keys, // page, pageSize, sort
  search: schemas.requiredString(100).optional(),
});

const loginSchema = Joi.object({
  email:    schemas.email.required(),
  password: schemas.password.required(),
});
```

### Failure response shape

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      { "location": "body", "field": "email",    "message": "\"email\" must be a valid email" },
      { "location": "body", "field": "password", "message": "\"password\" length must be at least 8 characters long" }
    ]
  }
}
```

### Coercion + stripping

By default the middleware **coerces** (e.g. `"42"` → `42` for `Joi.number()`)
and **strips** unknown fields. This means inside your handler you can trust
`req.body` to be type-correct and free of extra junk.

---

## 8. AWS S3 Utilities

A thin, ergonomic wrapper over AWS SDK v3.

### Create a client

```js
const { createS3Client } = require('@yourorg/backend-core');

const s3 = createS3Client({
  region: process.env.AWS_REGION,
  bucket: process.env.S3_BUCKET,
  // credentials default to the AWS SDK chain (env, ~/.aws/credentials, IAM role)
});
```

For S3-compatible services (MinIO, Wasabi, R2):

```js
const s3 = createS3Client({
  region: 'us-east-1',
  bucket: 'my-bucket',
  endpoint: 'http://minio.local:9000',
  accessKeyId: 'minio',
  secretAccessKey: 'minio123',
});
```

### Upload

```js
await s3.upload({
  key: 'avatars/user-123.png',
  body: fileBuffer,
  contentType: 'image/png',
  metadata: { uploadedBy: 'user-123' },
});
```

### Download

```js
const { body, contentType, metadata } = await s3.download('avatars/user-123.png');
res.setHeader('Content-Type', contentType);
res.send(body);
```

### Delete + list

```js
await s3.delete('avatars/user-123.png');

const files = await s3.list('avatars/');
// → [{ key, size, lastModified, etag }, ...]
```

### Pre-signed URLs

Let the browser download directly without proxying through your server:

```js
const url = await s3.getSignedUrl('avatars/user-123.png', { expiresIn: 3600 });
return success(res, { url });
```

Or let the browser upload directly to S3:

```js
const uploadUrl = await s3.getSignedUploadUrl('uploads/' + uuid(), {
  contentType: 'image/jpeg',
  expiresIn: 600,
});
return success(res, { uploadUrl });
```

### Check existence

```js
if (await s3.exists('avatars/user-123.png')) { /* ... */ }
```

### Access the raw client

```js
const { CopyObjectCommand } = require('@aws-sdk/client-s3');
await s3.raw.send(new CopyObjectCommand({ /* ... */ }));
```

---

## 9. Swagger / OpenAPI

Auto-generates an OpenAPI 3 spec from JSDoc annotations and serves Swagger UI.

### Setup

```js
const { setupSwagger } = require('@yourorg/backend-core');

setupSwagger(app, {
  title: 'User Service API',
  version: '1.0.0',
  description: 'Manages user accounts',
  servers: [
    { url: 'http://localhost:5000', description: 'Local' },
    { url: 'https://api.example.com', description: 'Production' },
  ],
  apis: ['./src/routes/*.js'],   // glob(s) to scan
  path: '/api-docs',             // Swagger UI mount point
});
```

Open `http://localhost:5000/api-docs` for the interactive UI. The raw spec
is at `http://localhost:5000/api-docs.json` (handy for client codegen).

### Annotate a route

```js
/**
 * @swagger
 * /users/{id}:
 *   get:
 *     summary: Get a user by ID
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: User found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserResponse'
 *       404:
 *         description: Not found
 */
router.get('/users/:id', handler);
```

### Define reusable components

```js
/**
 * @swagger
 * components:
 *   schemas:
 *     User:
 *       type: object
 *       properties:
 *         id:    { type: string, format: uuid }
 *         email: { type: string, format: email }
 *         name:  { type: string }
 *     UserResponse:
 *       allOf:
 *         - $ref: '#/components/schemas/User'
 *         - properties:
 *             createdAt: { type: string, format: date-time }
 */
```

### JWT auth in Swagger UI

Bearer auth is configured automatically. Click the **Authorize** button in
the UI and paste your JWT — subsequent requests include it.

---

## 10. Putting It All Together

A complete `server.js` using every module:

```js
require('dotenv').config();
const express = require('express');
const {
  createLogger, requestLogger,
  corsMiddleware, securityMiddleware, rateLimiter,
  asyncHandler, success, errorHandler, notFoundHandler, AppError,
  authenticate, authorize, signToken, hashPassword, comparePassword,
  validate, Joi, schemas,
  createS3Client, setupSwagger,
} = require('@yourorg/backend-core');

const app = express();
const logger = createLogger({ service: 'user-service' });
const s3 = createS3Client({
  region: process.env.AWS_REGION,
  bucket: process.env.S3_BUCKET,
});

// --- global middleware ---
app.use(securityMiddleware());
app.use(corsMiddleware({
  origins: process.env.CORS_ORIGINS?.split(',') || '*',
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(requestLogger(logger));

// --- docs ---
setupSwagger(app, {
  title: 'User Service',
  version: '1.0.0',
  apis: ['./src/routes/*.js'],
});

// --- rate limits ---
app.use('/api', rateLimiter({ max: 100 }));
app.use('/api/auth/login', rateLimiter({ max: 5, windowMs: 5 * 60 * 1000 }));

// --- routes ---
app.post('/api/auth/login',
  validate({ body: Joi.object({
    email:    schemas.email.required(),
    password: schemas.password.required(),
  }) }),
  asyncHandler(async (req, res) => {
    const user = await db.findUser(req.body.email);
    if (!user || !(await comparePassword(req.body.password, user.password_hash))) {
      throw new AppError('Invalid credentials', { status: 401, code: 'INVALID_CREDENTIALS' });
    }
    const token = signToken({ id: user.id, role: user.role });
    return success(res, { token, user: { id: user.id, role: user.role } });
  })
);

app.get('/api/users/me',
  authenticate(),
  asyncHandler(async (req, res) => {
    const user = await db.findUserById(req.user.id);
    return success(res, user);
  })
);

app.post('/api/admin/avatars',
  authenticate(),
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const url = await s3.getSignedUploadUrl(`avatars/${req.user.id}.png`);
    return success(res, { uploadUrl: url });
  })
);

// --- tail ---
app.use(notFoundHandler());
app.use(errorHandler(logger));

const port = process.env.PORT || 3000;
app.listen(port, () => logger.info(`Server running on :${port}`));
```

---

## 11. Troubleshooting

**Q: I get `JWT secret is required` when calling `signToken`.**
A: Set `JWT_SECRET` in `.env`, or pass `{ secret }` as a second argument.

**Q: CORS works for GET but blocks POST.**
A: Your client is sending custom headers — add them to `allowedHeaders`. Also
check that `methods` includes `POST` and `OPTIONS`.

**Q: Validation fails with "must be a valid email" but the field is empty.**
A: Add `.required()` if the field is mandatory, or `.optional().allow('')` to
permit an empty string.

**Q: S3 calls hang.**
A: Verify your AWS credentials chain. Try the AWS CLI from the same host:
`aws s3 ls s3://your-bucket`. If that works, the SDK will too.

**Q: Swagger UI shows no endpoints.**
A: The `apis` glob isn't matching your route files. Run
`node -e "console.log(require('glob').sync('./src/routes/*.js'))"` to verify.
Also confirm each route has a `@swagger` JSDoc block.

**Q: Rate limiter blocks me during testing.**
A: Skip it in tests by checking `process.env.NODE_ENV !== 'test'` before
mounting, or set `max` very high in your test config.

**Q: Helmet's CSP breaks my frontend assets.**
A: Pass `{ contentSecurityPolicy: false }` to `securityMiddleware()`, or
configure a CSP that allows your CDNs.

---

For release history, see `CHANGELOG.md`.
For bug reports or contributions, contact the Platform team.
