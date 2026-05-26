# @yourorg/frontend-core — User Manual

Version 1.0.0

A complete, module-by-module guide to using the shared frontend utilities.
Each section explains **what the module does**, **how to configure it**, and
**how to use it** with copy-pasteable examples.

---

## Table of Contents

1. [Installation](#1-installation)
2. [API Service Wrapper](#2-api-service-wrapper)
3. [Toast Notifications](#3-toast-notifications)
4. [Authentication Utilities](#4-authentication-utilities)
5. [Theme Management](#5-theme-management)
6. [Validation Helpers](#6-validation-helpers)
7. [File Upload Utilities](#7-file-upload-utilities)
8. [Shared UI Components](#8-shared-ui-components)
9. [Putting It All Together](#9-putting-it-all-together)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. Installation

```bash
npm install @yourorg/frontend-core react react-dom
```

If your organization hosts a private npm registry, configure `.npmrc`:

```
@yourorg:registry=https://npm.yourorg.com/
//npm.yourorg.com/:_authToken=${NPM_TOKEN}
```

Import the pieces you need:

```jsx
import {
  createApiClient,
  ToastProvider, useToast,
  AuthProvider, useAuth,
  ThemeProvider, useTheme,
  Button, Input, Modal, Spinner,
  FileUpload, uploadFile,
  validators, useForm,
} from '@yourorg/frontend-core';
```

CSS for the styled components (Toast, FileUpload, Button/Input/Modal) is
included automatically — no separate stylesheet import is needed.

---

## 2. API Service Wrapper

A pre-configured axios client that:

- Adds `Authorization: Bearer <token>` automatically from a getter you provide.
- Calls a hook you provide whenever the server returns 401.
- Unwraps the `{ success: true, data: ... }` envelope used by `@yourorg/backend-core` so your code just gets the data.
- Normalizes errors into a consistent `ApiError` shape.

### Create the client

```jsx
import { createApiClient } from '@yourorg/frontend-core';

export const api = createApiClient({
  baseURL: '/api',
  getToken: () => localStorage.getItem('token'),
  onUnauthorized: () => { window.location.href = '/login'; },
  timeout: 30000,
});
```

### Use it

```jsx
// GET — returns the unwrapped data
const users = await api.get('/users');           // → user array (not { success, data })

// POST / PUT / PATCH / DELETE
const created = await api.post('/users', { email, name });
await api.delete(`/users/${id}`);

// Paginated responses — get the full envelope (incl. meta)
const envelope = await api.getEnvelope('/users?page=2');
// → { success: true, data: [...], meta: { pagination: { page, total, ... } } }
```

### Error handling

```jsx
try {
  await api.post('/users', invalidPayload);
} catch (err) {
  // err is an ApiError:
  //   err.message  — human-readable text from the server
  //   err.code     — e.g. 'VALIDATION_ERROR'
  //   err.status   — HTTP status
  //   err.details  — validation breakdown (array)
  toast.error(err.message);
}
```

### Custom response unwrapping

If your backend doesn't use the standard envelope:

```jsx
const api = createApiClient({
  baseURL: '/api',
  transformResponse: (resp) => resp.data, // pass the raw axios .data through
});
```

### Multiple clients

If your app talks to several backends:

```jsx
export const userApi    = createApiClient({ baseURL: 'https://users.api.example.com' });
export const billingApi = createApiClient({ baseURL: 'https://billing.api.example.com' });
```

---

## 3. Toast Notifications

Stackable, dismissible notifications with optional action buttons.

### Setup

Wrap your app once:

```jsx
import { ToastProvider } from '@yourorg/frontend-core';

<ToastProvider position="top-right" defaultDuration={4000} maxToasts={5}>
  <App />
</ToastProvider>
```

Positions: `top-right`, `top-left`, `top-center`, `bottom-right`, `bottom-left`, `bottom-center`.

### Show toasts

```jsx
import { useToast } from '@yourorg/frontend-core';

function SaveButton() {
  const { success, error, info, warning, toast } = useToast();

  return (
    <button onClick={async () => {
      try {
        await api.post('/save');
        success('Changes saved');
      } catch (err) {
        error('Could not save', { duration: 6000 });
      }
    }}>Save</button>
  );
}
```

### Custom toast

```jsx
const { toast } = useToast();

toast('Custom message', {
  type: 'info',          // 'success' | 'error' | 'warning' | 'info'
  duration: 5000,        // ms; pass 0 to stick until dismissed
  action: {
    label: 'Undo',
    onClick: () => restoreItem(),
  },
});
```

### Programmatic dismiss

```jsx
const { dismiss, toast } = useToast();
const id = toast('Working…', { duration: 0 });
// ...later
dismiss(id);
```

### Styling

Override the CSS variables (e.g. in your app's global stylesheet):

```css
:root {
  --fc-toast-success: #059669;
  --fc-toast-error:   #b91c1c;
}
```

---

## 4. Authentication Utilities

Token-based auth state management with localStorage persistence and
automatic logout when the token expires.

### Setup

```jsx
import { AuthProvider } from '@yourorg/frontend-core';

<AuthProvider
  loginFn={(creds) => api.post('/auth/login', creds)}
  storageKey="myapp_auth"
>
  <App />
</AuthProvider>
```

`loginFn` returns the response body. It must contain a `token`, and
optionally a `user` object. The provider supports both `{ token, user }`
and `{ data: { token, user } }` shapes out of the box.

### Use it

```jsx
import { useAuth } from '@yourorg/frontend-core';

function LoginForm() {
  const { login } = useAuth();
  const [creds, setCreds] = useState({ email: '', password: '' });

  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      try {
        await login(creds);
        navigate('/dashboard');
      } catch (err) {
        toast.error(err.message);
      }
    }}>...</form>
  );
}

function Header() {
  const { user, isAuthenticated, logout } = useAuth();
  if (!isAuthenticated) return <a href="/login">Sign in</a>;
  return (
    <div>
      Hi, {user.name}
      <button onClick={logout}>Sign out</button>
    </div>
  );
}
```

### Manual JWT decoding

```jsx
import { decodeJwt, isTokenExpired } from '@yourorg/frontend-core';

const payload = decodeJwt(token);  // returns { id, role, exp, ... } or null
const expired = isTokenExpired(token);
```

> Note: `decodeJwt` only **reads** the JWT — it does **not** verify the
> signature. Never trust it for authorization decisions; the server must
> verify each request.

### Auto-logout

The provider sets a timer based on the `exp` claim and logs the user out
the moment the token expires, even if the tab has been idle.

### Updating the cached user

```jsx
const { updateUser } = useAuth();
// after a profile edit:
await api.put('/me', changes);
updateUser({ ...user, ...changes });
```

---

## 5. Theme Management

Switches `<html data-theme="light|dark">` and persists the choice. Lets
you toggle between any number of named themes you define.

### Setup

```jsx
import { ThemeProvider } from '@yourorg/frontend-core';

<ThemeProvider themes={['light', 'dark']} defaultTheme="light" respectSystem>
  <App />
</ThemeProvider>
```

On first load:
1. Use the value in localStorage if present.
2. Else use `defaultTheme` if set.
3. Else use the system's `prefers-color-scheme`.

If the user has never picked a theme, the provider listens to system
preference changes and follows them automatically.

### Define theme styles

```css
:root[data-theme='light'] {
  --bg: #ffffff;
  --text: #1e293b;
}

:root[data-theme='dark'] {
  --bg: #0f172a;
  --text: #f1f5f9;
}

body { background: var(--bg); color: var(--text); }
```

### Use it

```jsx
import { useTheme } from '@yourorg/frontend-core';

function ThemeToggle() {
  const { theme, setTheme, toggle, themes } = useTheme();
  return (
    <button onClick={toggle}>
      {theme === 'dark' ? '☀️' : '🌙'}
    </button>
  );
}
```

### Multiple themes

```jsx
<ThemeProvider themes={['light', 'dark', 'high-contrast']} />
```

`toggle()` cycles through them in order; or use `setTheme('high-contrast')`
to jump directly.

---

## 6. Validation Helpers

Two layers:

1. **Individual validators** — factories that produce `(value) => null | errorMessage` functions.
2. **`useForm`** — a minimal hook for full form state.

### Standalone validators

```jsx
import { validators, validateForm } from '@yourorg/frontend-core';

const rules = {
  email:    [validators.required(), validators.email()],
  password: [validators.required(), validators.strongPassword()],
  age:      [validators.numeric(), validators.min(18)],
};

const { isValid, errors } = validateForm(values, rules);
// errors: { email: 'Invalid email address' } (only first error per field)
```

### Available validators

| Validator | Description |
| --- | --- |
| `required(message?)` | Rejects null/undefined/'' and empty arrays |
| `email(message?)` | Permissive email regex |
| `minLength(n, message?)` | String length ≥ n |
| `maxLength(n, message?)` | String length ≤ n |
| `pattern(regex, message?)` | Must match regex |
| `strongPassword(message?)` | 8+ chars with upper, lower, number, special |
| `numeric(message?)` | Coerces and checks `Number.isFinite` |
| `min(n, message?)` | Number ≥ n |
| `max(n, message?)` | Number ≤ n |
| `url(message?)` | Valid URL (uses `new URL()`) |
| `matchField(name, getValues, message?)` | Equals another field's value |
| `custom(predicate, message?)` | Any custom check |

Validators that ignore empty values pass when the value is missing — chain
with `required()` if the field is mandatory.

### useForm hook

```jsx
import { useForm, validators, Button, Input } from '@yourorg/frontend-core';

function SignupForm() {
  const { values, errors, touched, handleChange, handleBlur, handleSubmit, isSubmitting } = useForm({
    initialValues: { email: '', password: '', confirm: '' },
    validate: {
      email:    [validators.required(), validators.email()],
      password: [validators.required(), validators.strongPassword()],
      confirm:  [validators.required(), validators.matchField('password', () => values, 'Passwords must match')],
    },
    onSubmit: async (vals) => {
      await api.post('/signup', vals);
    },
  });

  return (
    <form onSubmit={handleSubmit}>
      <Input
        label="Email" name="email" type="email"
        value={values.email}
        onChange={handleChange} onBlur={handleBlur}
        error={touched.email && errors.email}
      />
      <Input
        label="Password" name="password" type="password"
        value={values.password}
        onChange={handleChange} onBlur={handleBlur}
        error={touched.password && errors.password}
      />
      <Input
        label="Confirm" name="confirm" type="password"
        value={values.confirm}
        onChange={handleChange} onBlur={handleBlur}
        error={touched.confirm && errors.confirm}
      />
      <Button type="submit" loading={isSubmitting}>Sign up</Button>
    </form>
  );
}
```

`useForm` returns: `values`, `errors`, `touched`, `isSubmitting`,
`setValue`, `setValues`, `setErrors`, `handleChange`, `handleBlur`,
`handleSubmit`, and `reset`.

---

## 7. File Upload Utilities

A drag-and-drop component, a low-level XHR uploader with progress, and
validation helpers.

### Drag-and-drop component

```jsx
import { FileUpload, uploadFile, useToast } from '@yourorg/frontend-core';

function AvatarUploader() {
  const { success, error } = useToast();

  return (
    <FileUpload
      accept="image/png,image/jpeg"
      maxSizeMB={5}
      onUpload={async (file, setProgress) => {
        try {
          await uploadFile({
            url: '/api/avatars',
            file,
            field: 'avatar',
            headers: { Authorization: `Bearer ${token}` },
            onProgress: setProgress,
          });
          success('Avatar updated');
        } catch (err) {
          error(err.message);
        }
      }}
    />
  );
}
```

### Multiple files

```jsx
<FileUpload
  multiple
  accept=".pdf,.docx"
  maxSizeMB={20}
  onUpload={async (files) => {
    for (const f of files) {
      await uploadFile({ url: '/api/docs', file: f });
    }
  }}
/>
```

### Programmatic upload (no component)

```jsx
import { uploadFile, validateFile } from '@yourorg/frontend-core';

const err = validateFile(file, { accept: 'image/*', maxSizeMB: 2 });
if (err) { toast.error(err); return; }

const controller = new AbortController();
const result = await uploadFile({
  url: '/api/upload',
  file,
  onProgress: (p) => setProgressPercent(p),
  signal: controller.signal,            // call controller.abort() to cancel
});
```

### Upload to a pre-signed S3 URL

```jsx
// 1. Get a pre-signed URL from your backend
const { uploadUrl } = await api.post('/uploads/presign', { name: file.name, type: file.type });

// 2. PUT directly to S3 from the browser
await uploadFile({
  url: uploadUrl,
  method: 'PUT',
  file,
  field: 'file', // ignored when method is PUT — file sent as raw body? See note below.
});
```

> Note: For S3 PUT URLs you typically want to send the file as the raw
> request body, not as multipart form data. Use the raw axios client for
> that: `api.raw.put(uploadUrl, file, { headers: { 'Content-Type': file.type } })`.

### Helpers

```jsx
import { formatBytes, validateFile } from '@yourorg/frontend-core';

formatBytes(1572864)               // → "1.5 MB"
validateFile(file, { accept: 'image/*', maxSizeMB: 5 })  // → null or error string
```

---

## 8. Shared UI Components

Themed, accessible building blocks.

### Button

```jsx
import { Button } from '@yourorg/frontend-core';

<Button>Default (primary, md)</Button>
<Button variant="secondary" size="sm">Cancel</Button>
<Button variant="danger" onClick={handleDelete}>Delete</Button>
<Button variant="ghost">Outlined</Button>
<Button variant="link">Looks like a link</Button>

<Button loading>Saving…</Button>
<Button disabled>Unavailable</Button>
<Button size="lg" onClick={submit}>Save changes</Button>
```

Props: `variant` (`primary` | `secondary` | `danger` | `ghost` | `link`),
`size` (`sm` | `md` | `lg`), `loading`, `disabled`, plus every native
`<button>` prop.

### Input

```jsx
import { Input } from '@yourorg/frontend-core';

<Input
  label="Email"
  name="email"
  type="email"
  value={value}
  onChange={onChange}
  required
  hint="We'll never share this"
  error={touched && errors.email}
/>
```

Hint and error display swap automatically — if `error` is set, the hint is hidden.

### Modal

```jsx
import { Modal, Button } from '@yourorg/frontend-core';

const [open, setOpen] = useState(false);

<Modal
  isOpen={open}
  onClose={() => setOpen(false)}
  title="Delete account"
  size="md"   // 'sm' | 'md' | 'lg'
  footer={
    <>
      <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      <Button variant="danger" onClick={confirmDelete}>Delete</Button>
    </>
  }
>
  Are you sure? This cannot be undone.
</Modal>
```

Built-in: ESC to close, backdrop click to close, focus management, body
scroll locking.

### Spinner

```jsx
import { Spinner } from '@yourorg/frontend-core';

<Spinner />              // size="md"
<Spinner size="sm" />
<Spinner size="lg" label="Loading dashboard" />
```

---

## 9. Putting It All Together

A complete `App.jsx`:

```jsx
import {
  ToastProvider, AuthProvider, ThemeProvider,
  createApiClient, useAuth, useToast,
  Button, Input, useForm, validators,
} from '@yourorg/frontend-core';

const api = createApiClient({
  baseURL: '/api',
  getToken: () => JSON.parse(localStorage.getItem('myapp_auth') || '{}').token,
  onUnauthorized: () => { window.location.href = '/login'; },
});

function App() {
  return (
    <ThemeProvider themes={['light', 'dark']}>
      <ToastProvider position="top-right">
        <AuthProvider
          loginFn={(creds) => api.post('/auth/login', creds)}
          storageKey="myapp_auth"
        >
          <Router />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

function LoginPage() {
  const { login } = useAuth();
  const { error, success } = useToast();

  const form = useForm({
    initialValues: { email: '', password: '' },
    validate: {
      email:    [validators.required(), validators.email()],
      password: [validators.required(), validators.minLength(8)],
    },
    onSubmit: async (vals) => {
      try {
        await login(vals);
        success('Welcome back!');
      } catch (err) {
        error(err.message);
      }
    },
  });

  return (
    <form onSubmit={form.handleSubmit}>
      <Input
        label="Email" name="email" type="email"
        value={form.values.email} onChange={form.handleChange} onBlur={form.handleBlur}
        error={form.touched.email && form.errors.email}
      />
      <Input
        label="Password" name="password" type="password"
        value={form.values.password} onChange={form.handleChange} onBlur={form.handleBlur}
        error={form.touched.password && form.errors.password}
      />
      <Button type="submit" loading={form.isSubmitting}>Sign in</Button>
    </form>
  );
}
```

---

## 10. Troubleshooting

**Q: `useToast must be used inside <ToastProvider>` error.**
A: Your component is rendered outside the provider tree. Make sure
`<ToastProvider>` wraps every component that calls `useToast` (including
ones in error boundaries or portals).

**Q: API calls aren't getting the token.**
A: Check that `getToken` returns a string when one exists.
A common bug is forgetting to update the token getter after login —
either reach into the source of truth (e.g. localStorage) inside
`getToken`, or recreate the client when the token changes.

**Q: Toast appears but immediately disappears.**
A: A toast with `duration: 0` sticks until dismissed; otherwise the default
is 4 seconds. Pass `{ duration: 8000 }` to keep it longer.

**Q: Theme toggle doesn't persist across reloads.**
A: Check that localStorage is accessible — incognito modes and some
embedded browsers block it. The provider catches the exception silently.

**Q: `validateFile` rejects valid images.**
A: Browsers occasionally provide unusual MIME types (e.g. `image/jpg`
instead of `image/jpeg`). Use a wildcard like `accept="image/*"` for
permissive checks.

**Q: FileUpload uploads but never reports 100%.**
A: Your XHR is succeeding but the server hasn't returned `Content-Length`
on the request. Confirm via DevTools that `xhr.upload.onprogress` fires.

**Q: Modal scroll lock doesn't unlock if user navigates while open.**
A: Always toggle `isOpen` to `false` before unmounting the route.
The provider cleans up on unmount, but route transitions sometimes race
with that.

**Q: Why doesn't the auth provider refresh expired tokens?**
A: It doesn't, by design. Refresh-token flows differ across backends.
Wire your own refresh into `onUnauthorized` of the API client:
detect the 401, call your refresh endpoint, retry the original request,
or fall back to logout.

---

For release history, see `CHANGELOG.md`.
For bug reports or contributions, contact the Platform team.
