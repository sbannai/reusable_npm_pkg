# Changelog

All notable changes to **@yourorg/frontend-core** are documented here.

The project follows [Semantic Versioning](https://semver.org/):

- **MAJOR** — breaking changes
- **MINOR** — new features, backwards compatible
- **PATCH** — backwards-compatible bug fixes

---

## [1.0.0] — 2024-12-15

Initial public release.

### Added
- **API service wrapper** (`createApiClient`) — Axios-based HTTP client with token injection from a configurable getter, 401-handler hook for redirects/refresh flows, automatic unwrapping of the `{ success, data }` envelope used by `@yourorg/backend-core`, normalized `ApiError` shape, and a `getEnvelope` escape hatch for paginated responses.
- **Toast notifications** (`ToastProvider`, `useToast`) — Stackable, dismissible notifications with six positions (top/bottom × left/center/right), four types (success/error/warning/info), per-toast duration, optional action buttons, sticky toasts (`duration: 0`), and `maxToasts` cap.
- **Authentication utilities** (`AuthProvider`, `useAuth`, `decodeJwt`, `isTokenExpired`) — Token + user persistence to localStorage, auto-logout via JWT `exp` timer, namespaced storage key, support for both `{ token, user }` and `{ data: { token, user } }` response shapes, and an `updateUser` helper for post-edit refreshes.
- **Theme management** (`ThemeProvider`, `useTheme`) — Any number of named themes, applied to `<html data-theme="…">`, persisted in localStorage, with respect for system `prefers-color-scheme` on first load and live updates when the system theme changes and no explicit choice has been made.
- **Validation helpers** (`validators`, `validateForm`, `useForm`) — Composable per-field validators (`required`, `email`, `minLength`, `maxLength`, `pattern`, `strongPassword`, `numeric`, `min`, `max`, `url`, `matchField`, `custom`) and a minimal `useForm` hook providing `values`, `errors`, `touched`, `isSubmitting`, change/blur/submit handlers, and `reset`.
- **File upload utilities** (`FileUpload`, `uploadFile`, `validateFile`, `formatBytes`) — Drag-and-drop component with accept-pattern + max-size validation, progress reporting via XHR, single or multi-file mode, cancellation via `AbortSignal`, and direct support for both multipart and pre-signed PUT flows.
- **Shared UI components** (`Button`, `Input`, `Modal`, `Spinner`) — Themeable, accessible building blocks: button with five variants and three sizes plus loading state, labeled input with hint and error display, modal with ESC handling, backdrop close, focus management and body scroll locking, and three sizes of spinner.

### CSS / theming
- All styled components consume CSS custom properties prefixed with `--fc-`.
- Built-in dark theme styles activate via `[data-theme='dark']` on the document root.
- Styles are imported automatically from the component modules — no separate stylesheet import required by consumers.

### Accessibility
- All interactive components support keyboard navigation.
- Modals trap focus, lock body scroll, and dismiss on ESC.
- Toasts use `aria-live="polite"` regions.
- Spinners expose `role="status"` and visually hidden labels.

### Tested
- React **17** and **18**.
- Chrome, Firefox, Safari, and Edge (latest two versions each).
- Node.js **16, 18, 20** for the build pipeline.

### Known issues
- The auth provider does not implement refresh-token rotation. Apps that need it should wire their refresh flow into the API client's `onUnauthorized` hook (the manual shows how).
- File upload progress relies on `xhr.upload.onprogress`, which doesn't report when the server response is buffered (e.g. behind certain proxies). Consider polling for status when uploading very large files through such infrastructure.
- The validators module returns only the **first** error message per field. Multiple errors per field is planned for 1.1.
- ESM-only consumers (e.g. native Node ESM apps without a bundler) currently need a `--experimental-specifier-resolution=node` flag. A dual CJS/ESM build is planned for 1.1.

### Upgrade notes
- N/A (initial release).

---

## [Unreleased]

Planned for upcoming releases:

- **1.1** — Multi-error reporting in `validateForm` / `useForm`; refresh-token utility helper; dual CJS/ESM build; tree-shakeable exports.
- **1.2** — Additional UI primitives (Select, Checkbox, RadioGroup, Tabs, Tooltip, DropdownMenu); RTL layout support; reduced-motion respect for toast and modal animations.
- **2.0** — TypeScript first-class support (type definitions shipped, not just inferred); migration to React 19; suspense-friendly auth refresh.

---

## Versioning policy

- We follow **semver strictly**. A breaking change to a component prop or
  exported name bumps the major version.
- Deprecations are announced one minor version before removal and emit a
  `console.warn` at runtime.
- Security patches are released as patch versions on supported majors for
  18 months after the next major lands.
