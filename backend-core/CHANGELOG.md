# Changelog

All notable changes to **@yourorg/backend-core** are documented here.

The project follows [Semantic Versioning](https://semver.org/):

- **MAJOR** — breaking changes
- **MINOR** — new features, backwards compatible
- **PATCH** — backwards-compatible bug fixes

---

## [1.0.0] — 2024-12-15

Initial public release.

### Added
- **Logger** (`createLogger`, `requestLogger`) — Winston-based structured logger with service tagging, configurable log level, optional file rotation, and JSON output for production. Includes an Express HTTP access-log middleware.
- **CORS middleware** (`corsMiddleware`) — whitelist-friendly wrapper around the `cors` package supporting string arrays, regex patterns, and custom origin functions.
- **Security middleware** (`securityMiddleware`, `rateLimiter`) — Helmet for HTTP security headers + IP-based rate limiting with a consistent JSON error shape.
- **JWT authentication** (`signToken`, `verifyToken`, `hashPassword`, `comparePassword`, `authenticate`, `authorize`) — token issuance/verification, bcrypt password helpers, and role-based middleware.
- **Response handlers** (`success`, `paginated`, `fail`, `AppError`, `asyncHandler`, `errorHandler`, `notFoundHandler`) — standardized `{ success, data | error }` envelope across all services.
- **Validation middleware** (`validate`, `schemas`, `Joi`) — Joi schema runner for body / query / params with automatic coercion + stripping of unknown fields and rich error details.
- **AWS S3 utilities** (`createS3Client`) — typed wrapper over AWS SDK v3 with upload, download, list, delete, exists, and pre-signed URL helpers. Supports S3-compatible endpoints (MinIO, R2, Wasabi).
- **Swagger / OpenAPI** (`setupSwagger`) — auto-generates an OpenAPI 3 spec from JSDoc annotations and serves Swagger UI with bearer-auth pre-configured.

### Configuration
- Default behavior is opinionated but every module accepts an options object.
- Required env vars are documented in `README.md` and `USER_MANUAL.md`.

### Tested
- Node.js **16, 18, 20** on Linux + macOS.
- Express **4.17+**.

### Known issues
- Helmet's default Content-Security-Policy may conflict with apps that load assets from external CDNs. Work-around: `securityMiddleware({ contentSecurityPolicy: false })`. CSP customization helper is planned for 1.1.
- `setupSwagger` does not yet support multi-document specs (e.g. one OpenAPI doc per microservice merged into one). Planned for 1.2.
- `rateLimiter` uses in-memory storage by default — this resets on restart and isn't shared across instances. For multi-instance deployments, configure a Redis store (Redis adapter helper coming in 1.1).

### Upgrade notes
- N/A (initial release).

---

## [Unreleased]

Planned for upcoming releases:

- **1.1** — Redis-backed rate-limit store helper; CSP customization helper; refresh-token utilities; structured audit logging.
- **1.2** — Multi-spec Swagger composition; optional Zod adapter alongside Joi.
- **2.0** — TypeScript first-class support; ESM build alongside CommonJS.

---

## Versioning policy

- We follow **semver strictly**. A breaking change to a function signature or
  exported name bumps the major version.
- Deprecations are announced one minor version before removal and emit a
  `console.warn` at runtime.
- Security patches are released as patch versions on supported majors for
  18 months after the next major lands.
