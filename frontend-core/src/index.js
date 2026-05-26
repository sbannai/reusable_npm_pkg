/**
 * @yourorg/frontend-core
 *
 * Single entry point — re-exports every public utility.
 */

// API service wrapper
export { createApiClient, default as apiClient } from './services/api';

// Toast notifications
export { ToastProvider, useToast } from './components/Toast';

// Auth utilities
export {
  AuthProvider,
  useAuth,
  decodeJwt,
  isTokenExpired,
} from './services/auth';

// Theme management
export { ThemeProvider, useTheme } from './services/theme';

// Validation helpers
export { validators, validateForm, useForm } from './validators/validate';

// File upload utilities
export {
  FileUpload,
  uploadFile,
  validateFile,
  formatBytes,
} from './components/FileUpload';

// Shared UI components
export { Button, Input, Modal, Spinner } from './components/UI';
