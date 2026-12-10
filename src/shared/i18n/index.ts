import type { LocaleCode, MessageCatalog } from './types.ts';
import { viCatalog } from './vi.ts';

export const DEFAULT_LOCALE: LocaleCode = 'vi';

export const SUPPORTED_LOCALES: readonly LocaleCode[] = ['vi'] as const;

export const PLANNED_LOCALES: readonly LocaleCode[] = ['en'] as const;

export function getMessages(locale: LocaleCode = DEFAULT_LOCALE): MessageCatalog {
  switch (locale) {
    case 'vi':
      return viCatalog;
    case 'en':
      // English translation is planned for a subsequent phase; fall back to Vietnamese explicitly.
      return viCatalog;
  }
}

export * from './types.ts';
export { viCatalog } from './vi.ts';
