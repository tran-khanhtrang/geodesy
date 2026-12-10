import {
  DEFAULT_THEME_PREFERENCE,
  parseThemePreference,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from '../../app/theme.ts';

/**
 * Stores only the non-sensitive UI theme preference in browser localStorage.
 * Gracefully falls back when storage is unavailable or blocked.
 */
export function loadThemePreference(): ThemePreference {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return DEFAULT_THEME_PREFERENCE;
    }
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return parseThemePreference(raw);
  } catch {
    return DEFAULT_THEME_PREFERENCE;
  }
}

export function saveThemePreference(preference: ThemePreference): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    return true;
  } catch {
    return false;
  }
}
