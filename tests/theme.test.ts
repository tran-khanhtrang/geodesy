import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME_PREFERENCE,
  parseThemePreference,
  resolveTheme,
} from '../src/app/theme.ts';

describe('Theme preference parsing and resolution', () => {
  it('parses valid theme preferences and falls back to system on invalid values', () => {
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('system')).toBe('system');
    expect(parseThemePreference(null)).toBe(DEFAULT_THEME_PREFERENCE);
    expect(parseThemePreference(undefined)).toBe(DEFAULT_THEME_PREFERENCE);
    expect(parseThemePreference('high-contrast')).toBe(DEFAULT_THEME_PREFERENCE);
  });

  it('resolves effective light/dark theme accurately', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('dark', true)).toBe('dark');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
});
