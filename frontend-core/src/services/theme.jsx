/**
 * Theme management.
 *
 *  - <ThemeProvider> sets `data-theme="<name>"` on document.documentElement
 *  - useTheme() hook returns { theme, setTheme, toggle }
 *  - Persists choice in localStorage
 *  - Respects system preference on first load (if no stored choice)
 *
 * Usage:
 *   <ThemeProvider themes={['light', 'dark']} defaultTheme="light">
 *     <App />
 *   </ThemeProvider>
 *
 *   const { theme, toggle } = useTheme();
 *
 * CSS:
 *   :root[data-theme="light"] { --bg: white; --text: #1e293b; }
 *   :root[data-theme="dark"]  { --bg: #0f172a; --text: #f1f5f9; }
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const ThemeContext = createContext(null);

const STORAGE_KEY = '_fc_theme';

function readStoredTheme(allowed) {
  try {
    const t = localStorage.getItem(STORAGE_KEY);
    if (t && allowed.includes(t)) return t;
  } catch { /* ignore */ }
  return null;
}

function detectSystemTheme() {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

/**
 * @param {Object} props
 * @param {React.ReactNode} props.children
 * @param {string[]} [props.themes=['light','dark']]
 * @param {string} [props.defaultTheme]                     - falls back to system pref
 * @param {boolean} [props.respectSystem=true]
 */
export function ThemeProvider({
  children,
  themes = ['light', 'dark'],
  defaultTheme,
  respectSystem = true,
}) {
  const [theme, setThemeState] = useState(() => {
    const stored = readStoredTheme(themes);
    if (stored) return stored;
    if (defaultTheme && themes.includes(defaultTheme)) return defaultTheme;
    if (respectSystem) {
      const sys = detectSystemTheme();
      if (themes.includes(sys)) return sys;
    }
    return themes[0];
  });

  // Apply to <html> + persist
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(STORAGE_KEY, theme); } catch { /* ignore */ }
  }, [theme]);

  // Watch for system theme changes (only when user hasn't set one explicitly)
  useEffect(() => {
    if (!respectSystem || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e) => {
      if (!readStoredTheme(themes)) {
        const sys = e.matches ? 'dark' : 'light';
        if (themes.includes(sys)) setThemeState(sys);
      }
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [respectSystem, themes]);

  const setTheme = useCallback((next) => {
    if (themes.includes(next)) setThemeState(next);
  }, [themes]);

  const toggle = useCallback(() => {
    setThemeState((cur) => {
      const idx = themes.indexOf(cur);
      return themes[(idx + 1) % themes.length];
    });
  }, [themes]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggle, themes }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}
