/**
 * Authentication utilities.
 *
 *  - AuthProvider context that persists token + user in localStorage
 *  - useAuth() hook
 *  - Helper functions: decodeJwt, isTokenExpired
 *
 * Usage:
 *   import { AuthProvider, useAuth } from '@yourorg/frontend-core';
 *
 *   <AuthProvider
 *     loginFn={(creds) => api.post('/auth/login', creds)}
 *     storageKey="myapp_auth"
 *   >
 *     <App />
 *   </AuthProvider>
 *
 *   const { user, login, logout, isAuthenticated } = useAuth();
 */

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';

const AuthContext = createContext(null);

/**
 * Decode a JWT payload without verifying the signature.
 * Useful for reading exp/role client-side. NEVER trust this for authorization
 * — the server must verify the signature.
 *
 * @param {string} token
 * @returns {Object|null}
 */
export function decodeJwt(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/**
 * Check whether a JWT is expired (based on its `exp` claim).
 * @param {string} token
 * @returns {boolean}  true if expired or undecodable
 */
export function isTokenExpired(token) {
  const decoded = decodeJwt(token);
  if (!decoded || !decoded.exp) return true;
  return decoded.exp * 1000 < Date.now();
}

/**
 * AuthProvider.
 *
 * @param {Object} props
 * @param {React.ReactNode} props.children
 * @param {Function} [props.loginFn]   - async (credentials) => { token, user }
 *                                       Required to call login(); not required just to read state.
 * @param {string} [props.storageKey='auth'] - localStorage namespace key
 */
export function AuthProvider({ children, loginFn, storageKey = 'auth' }) {
  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return { token: null, user: null };
      const parsed = JSON.parse(raw);
      if (parsed.token && isTokenExpired(parsed.token)) {
        localStorage.removeItem(storageKey);
        return { token: null, user: null };
      }
      return parsed;
    } catch {
      return { token: null, user: null };
    }
  });

  const persist = useCallback(
    (next) => {
      setState(next);
      if (next.token) {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } else {
        localStorage.removeItem(storageKey);
      }
    },
    [storageKey]
  );

  const login = useCallback(
    async (credentials) => {
      if (typeof loginFn !== 'function') {
        throw new Error('AuthProvider: loginFn was not provided');
      }
      const result = await loginFn(credentials);
      // Support both { token, user } and { data: { token, user } } shapes
      const data = result?.data || result;
      if (!data?.token) throw new Error('Login response missing token');
      persist({ token: data.token, user: data.user || null });
      return data;
    },
    [loginFn, persist]
  );

  const logout = useCallback(() => persist({ token: null, user: null }), [persist]);

  // Auto-logout when token expires while the app is open
  useEffect(() => {
    if (!state.token) return;
    const decoded = decodeJwt(state.token);
    if (!decoded?.exp) return;
    const msUntilExpiry = decoded.exp * 1000 - Date.now();
    if (msUntilExpiry <= 0) {
      logout();
      return;
    }
    const t = setTimeout(logout, msUntilExpiry);
    return () => clearTimeout(t);
  }, [state.token, logout]);

  const value = {
    user: state.user,
    token: state.token,
    isAuthenticated: !!state.token,
    login,
    logout,
    /** Manually update the stored user (e.g. after profile edit) */
    updateUser: (user) => persist({ ...state, user }),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
