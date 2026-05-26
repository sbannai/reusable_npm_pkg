# @yourorg/frontend-core

Shared frontend utilities for React applications. One install brings in
standardized **toast notifications**, **API service wrapper**, **auth
utilities**, **shared UI components** (Button/Input/Modal/Spinner),
**file upload utilities**, **theme management**, and **validation helpers**.

Built to eliminate duplicate UI boilerplate across apps and give every team
the same, themeable baseline.

---

## Install

```bash
npm install @yourorg/frontend-core
```

Peer dependencies (must be installed in the consuming app):

```bash
npm install react react-dom
```

## Quick start

```jsx
import {
  ToastProvider, useToast,
  AuthProvider, useAuth,
  ThemeProvider, useTheme,
  createApiClient,
  Button, Input, Modal,
  FileUpload,
  validators, useForm,
} from '@yourorg/frontend-core';

const api = createApiClient({
  baseURL: '/api',
  getToken: () => localStorage.getItem('token'),
});

function App() {
  return (
    <ThemeProvider themes={['light', 'dark']}>
      <ToastProvider position="top-right">
        <AuthProvider loginFn={(creds) => api.post('/auth/login', creds)}>
          <Main />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

function Main() {
  const { success, error } = useToast();
  const { user, logout } = useAuth();
  const { toggle } = useTheme();
  return (
    <>
      <Button onClick={() => success('Hello!')}>Notify</Button>
      <Button variant="ghost" onClick={toggle}>Toggle theme</Button>
      {user && <Button variant="danger" onClick={logout}>Logout</Button>}
    </>
  );
}
```

## What's in the box

| Module | Exports | Purpose |
| --- | --- | --- |
| API wrapper | `createApiClient` | Axios client with token injection + 401 handling + envelope unwrapping |
| Toasts | `ToastProvider`, `useToast` | Stackable notifications with positions, durations, actions |
| Auth | `AuthProvider`, `useAuth`, `decodeJwt`, `isTokenExpired` | Login state, localStorage persistence, auto-logout on expiry |
| Theme | `ThemeProvider`, `useTheme` | Light/dark themes via `data-theme` attribute, system-preference aware |
| Validation | `validators`, `validateForm`, `useForm` | Per-field validators + minimal form hook |
| File upload | `FileUpload`, `uploadFile`, `validateFile`, `formatBytes` | Drag-and-drop component + progress reporting |
| UI components | `Button`, `Input`, `Modal`, `Spinner` | Accessible, themeable building blocks |

## Theming

All components consume CSS variables. To re-brand:

```css
:root {
  --fc-primary:    #7c3aed;
  --fc-primary-dark: #6d28d9;
  --fc-danger:     #e11d48;
}
```

## See also

- **`USER_MANUAL.md`** — full module-by-module guide with copy-pasteable examples
- **`CHANGELOG.md`** — release history

## License

MIT
