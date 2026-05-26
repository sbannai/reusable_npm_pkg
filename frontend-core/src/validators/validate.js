/**
 * Form validation helpers.
 *
 * Two layers:
 *   1. Individual validator functions — each returns null if valid, or a string error.
 *   2. `validateForm(values, rules)` — runs many rules at once, returns { isValid, errors }
 *   3. `useForm()` React hook for form state management.
 *
 * Usage (functions):
 *   import { validators, validateForm } from '@yourorg/frontend-core';
 *   const errors = validateForm(values, {
 *     email:    [validators.required(), validators.email()],
 *     password: [validators.required(), validators.minLength(8)],
 *   });
 *
 * Usage (hook):
 *   const { values, errors, handleChange, handleSubmit } = useForm({
 *     initialValues: { email: '', password: '' },
 *     validate: { email: [validators.required(), validators.email()] },
 *     onSubmit: async (vals) => { await api.post('/login', vals); },
 *   });
 */

import { useState, useCallback } from 'react';

/* ============================================================
 * Individual validators
 * Each is a factory that returns a (value) => null | errorMsg
 * ============================================================ */
export const validators = {
  required: (message = 'This field is required') => (v) => {
    if (v === undefined || v === null || v === '') return message;
    if (Array.isArray(v) && v.length === 0) return message;
    return null;
  },

  email: (message = 'Invalid email address') => (v) => {
    if (!v) return null; // chain with required() if mandatory
    // Reasonably permissive — full RFC compliance isn't worth the complexity
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? null : message;
  },

  minLength: (min, message) => (v) => {
    if (!v) return null;
    return v.length >= min ? null : (message || `Must be at least ${min} characters`);
  },

  maxLength: (max, message) => (v) => {
    if (!v) return null;
    return v.length <= max ? null : (message || `Must be at most ${max} characters`);
  },

  pattern: (regex, message = 'Invalid format') => (v) => {
    if (!v) return null;
    return regex.test(v) ? null : message;
  },

  /** Strong password: 8+ chars, 1 upper, 1 lower, 1 number, 1 special */
  strongPassword: (message) => (v) => {
    if (!v) return null;
    const ok = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/.test(v);
    return ok ? null : (message || 'Use 8+ chars with upper, lower, number, and special');
  },

  numeric: (message = 'Must be a number') => (v) => {
    if (v === undefined || v === null || v === '') return null;
    return Number.isFinite(Number(v)) ? null : message;
  },

  min: (n, message) => (v) => {
    if (v === undefined || v === null || v === '') return null;
    return Number(v) >= n ? null : (message || `Must be at least ${n}`);
  },

  max: (n, message) => (v) => {
    if (v === undefined || v === null || v === '') return null;
    return Number(v) <= n ? null : (message || `Must be at most ${n}`);
  },

  url: (message = 'Invalid URL') => (v) => {
    if (!v) return null;
    try { new URL(v); return null; } catch { return message; }
  },

  /** Validate that value equals another field (e.g. password confirmation). */
  matchField: (otherFieldName, getValues, message = 'Values do not match') => (v) => {
    return v === getValues()[otherFieldName] ? null : message;
  },

  /** Custom predicate */
  custom: (predicate, message = 'Invalid value') => (v) =>
    predicate(v) ? null : message,
};

/**
 * Run a set of rules over a values object.
 *
 * @param {Object} values    - { fieldName: value }
 * @param {Object} rules     - { fieldName: [validatorFn, validatorFn, ...] }
 * @returns {{ isValid: boolean, errors: Object }}
 *
 *   errors shape: { fieldName: 'first error message' }
 */
export function validateForm(values, rules) {
  const errors = {};
  for (const field of Object.keys(rules)) {
    for (const rule of rules[field]) {
      const err = rule(values[field], values);
      if (err) { errors[field] = err; break; }
    }
  }
  return { isValid: Object.keys(errors).length === 0, errors };
}

/**
 * useForm — minimal form state hook.
 *
 * @param {Object} config
 * @param {Object} config.initialValues
 * @param {Object} [config.validate]              - rules map
 * @param {Function} config.onSubmit              - (values) => Promise|void
 * @param {boolean} [config.validateOnChange=false]
 */
export function useForm({ initialValues, validate = {}, onSubmit, validateOnChange = false }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [isSubmitting, setSubmitting] = useState(false);

  const setValue = useCallback((name, value) => {
    setValues((prev) => {
      const next = { ...prev, [name]: value };
      if (validateOnChange && validate[name]) {
        const fieldErr = validate[name]
          .map((r) => r(value, next))
          .find(Boolean) || null;
        setErrors((e) => ({ ...e, [name]: fieldErr }));
      }
      return next;
    });
  }, [validate, validateOnChange]);

  const handleChange = useCallback((e) => {
    const { name, value, type, checked } = e.target;
    setValue(name, type === 'checkbox' ? checked : value);
  }, [setValue]);

  const handleBlur = useCallback((e) => {
    const { name } = e.target;
    setTouched((t) => ({ ...t, [name]: true }));
    if (validate[name]) {
      const fieldErr = validate[name]
        .map((r) => r(values[name], values))
        .find(Boolean) || null;
      setErrors((e) => ({ ...e, [name]: fieldErr }));
    }
  }, [values, validate]);

  const handleSubmit = useCallback(async (e) => {
    if (e?.preventDefault) e.preventDefault();
    const { isValid, errors: newErrors } = validateForm(values, validate);
    setErrors(newErrors);
    setTouched(Object.keys(values).reduce((acc, k) => ({ ...acc, [k]: true }), {}));
    if (!isValid) return;
    setSubmitting(true);
    try {
      await onSubmit(values);
    } finally {
      setSubmitting(false);
    }
  }, [values, validate, onSubmit]);

  const reset = useCallback(() => {
    setValues(initialValues);
    setErrors({});
    setTouched({});
  }, [initialValues]);

  return {
    values, errors, touched, isSubmitting,
    setValue, setValues, setErrors,
    handleChange, handleBlur, handleSubmit, reset,
  };
}
