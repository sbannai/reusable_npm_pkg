/**
 * Shared UI components.
 *
 *  - <Button>  — variants: primary, secondary, danger, ghost, link; sizes: sm, md, lg; loading state
 *  - <Input>   — labeled text input with error display
 *  - <Modal>   — accessible modal dialog with backdrop
 *  - <Spinner> — loading spinner
 *
 * All components consume CSS variables so they can be re-themed by the host app.
 */

import React, { useEffect, useRef } from 'react';
import './ui.css';

/* ---------------- Button ---------------- */
export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...rest
}) {
  const classes = [
    'fc-btn',
    `fc-btn-${variant}`,
    `fc-btn-${size}`,
    loading && 'fc-btn-loading',
    className,
  ].filter(Boolean).join(' ');

  return (
    <button type={type} className={classes} disabled={disabled || loading} {...rest}>
      {loading && <span className="fc-btn-spinner" aria-hidden="true" />}
      <span className={loading ? 'fc-btn-text-loading' : ''}>{children}</span>
    </button>
  );
}

/* ---------------- Input ---------------- */
export function Input({
  label,
  error,
  hint,
  id,
  name,
  type = 'text',
  required,
  className = '',
  ...rest
}) {
  const fieldId = id || `fc-input-${name || Math.random().toString(36).slice(2, 8)}`;
  return (
    <div className={`fc-form-group ${error ? 'fc-has-error' : ''} ${className}`}>
      {label && (
        <label htmlFor={fieldId} className="fc-label">
          {label}
          {required && <span className="fc-required" aria-hidden="true"> *</span>}
        </label>
      )}
      <input
        id={fieldId}
        name={name}
        type={type}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${fieldId}-err` : hint ? `${fieldId}-hint` : undefined}
        className="fc-input"
        {...rest}
      />
      {error && <div id={`${fieldId}-err`} className="fc-error-text">{error}</div>}
      {!error && hint && <div id={`${fieldId}-hint`} className="fc-hint-text">{hint}</div>}
    </div>
  );
}

/* ---------------- Modal ---------------- */
export function Modal({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  closeOnBackdrop = true,
  footer,
}) {
  const modalRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    // lock body scroll
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // focus the modal
    modalRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fc-modal-backdrop"
      onClick={() => closeOnBackdrop && onClose?.()}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? 'fc-modal-title' : undefined}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className={`fc-modal fc-modal-${size}`}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="fc-modal-header">
            <h3 id="fc-modal-title">{title}</h3>
            <button
              className="fc-modal-close"
              aria-label="Close"
              onClick={() => onClose?.()}
            >×</button>
          </div>
        )}
        <div className="fc-modal-body">{children}</div>
        {footer && <div className="fc-modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------------- Spinner ---------------- */
export function Spinner({ size = 'md', label = 'Loading' }) {
  return (
    <div className={`fc-spinner fc-spinner-${size}`} role="status" aria-label={label}>
      <span className="fc-sr-only">{label}…</span>
    </div>
  );
}
