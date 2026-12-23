/**
 * Light / dark theme (v3.2).
 *
 * The app follows the operating system's `prefers-color-scheme` until the
 * visitor presses the header toggle; that choice is then remembered in
 * localStorage. The resolved theme is always written to
 * `<html data-theme="light|dark">` so the CSS token set can swap.
 */

export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'korea-plancheck-theme';
export const THEME_LIGHT_COLOR = '#FAFAF8';
export const THEME_DARK_COLOR = '#0B0F0E';

export function systemTheme(): Theme {
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
  } catch {
    // matchMedia can throw in some embedded webviews — fall back to light
  }
  return 'light';
}

export function readStoredTheme(): Theme | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

export function resolveInitialTheme(): Theme {
  return readStoredTheme() ?? systemTheme();
}

export function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? THEME_DARK_COLOR : THEME_LIGHT_COLOR);
}

export function storeTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // private mode / storage disabled — the toggle still works for this session
  }
}

export function initTheme(): Theme {
  const theme = resolveInitialTheme();
  applyTheme(theme);
  return theme;
}

export function nextTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark';
}
