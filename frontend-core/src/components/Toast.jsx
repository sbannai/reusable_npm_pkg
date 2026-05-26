/**
 * Toast notification system.
 *
 * Provides:
 *   <ToastProvider> — wrap your app once
 *   useToast()      — { toast, success, error, info, warning, dismiss }
 *
 * Usage:
 *   import { ToastProvider, useToast } from '@yourorg/frontend-core';
 *
 *   <ToastProvider position="top-right">
 *     <App />
 *   </ToastProvider>
 *
 *   const { success, error } = useToast();
 *   success('Saved!');
 *   error('Something went wrong', { duration: 6000 });
 */

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import './toast.css';

const ToastContext = createContext(null);

let counter = 0;
const nextId = () => `toast-${++counter}-${Date.now()}`;

const ICONS = {
  success: '✓',
  error: '✕',
  warning: '!',
  info: 'i',
};

/**
 * Top-level provider. Wrap your app with this once.
 *
 * @param {Object} props
 * @param {React.ReactNode} props.children
 * @param {string} [props.position='top-right']
 *        One of: top-right, top-left, top-center, bottom-right, bottom-left, bottom-center
 * @param {number} [props.defaultDuration=4000] - ms
 * @param {number} [props.maxToasts=5]
 */
export function ToastProvider({
  children,
  position = 'top-right',
  defaultDuration = 4000,
  maxToasts = 5,
}) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((cur) => cur.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (message, options = {}) => {
      const id = options.id || nextId();
      const toast = {
        id,
        message,
        type: options.type || 'info',
        duration: options.duration ?? defaultDuration,
        action: options.action || null,
      };
      setToasts((cur) => {
        const next = [...cur, toast];
        return next.length > maxToasts ? next.slice(-maxToasts) : next;
      });
      if (toast.duration > 0) {
        setTimeout(() => dismiss(id), toast.duration);
      }
      return id;
    },
    [defaultDuration, maxToasts, dismiss]
  );

  const api = {
    toast: show,
    success: (msg, opts) => show(msg, { ...opts, type: 'success' }),
    error:   (msg, opts) => show(msg, { ...opts, type: 'error' }),
    warning: (msg, opts) => show(msg, { ...opts, type: 'warning' }),
    info:    (msg, opts) => show(msg, { ...opts, type: 'info' }),
    dismiss,
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className={`toast-container toast-${position}`} role="region" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`} role="alert">
            <span className="toast-icon" aria-hidden="true">{ICONS[t.type]}</span>
            <span className="toast-message">{t.message}</span>
            {t.action && (
              <button
                className="toast-action"
                onClick={() => { t.action.onClick(); dismiss(t.id); }}
              >
                {t.action.label}
              </button>
            )}
            <button
              className="toast-close"
              aria-label="Dismiss"
              onClick={() => dismiss(t.id)}
            >×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Hook to access the toast API.
 *
 * @returns {{toast, success, error, warning, info, dismiss}}
 */
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
