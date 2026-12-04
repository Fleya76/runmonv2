/**
 * Langue de l'interface. Module pur (sans React Native) : lu par les formats et
 * les textes hors composants, testé avec Vitest.
 */
export const LOCALES = ['fr', 'en', 'es'] as const;
export type Locale = (typeof LOCALES)[number];

/** Langue d'origine du jeu, et repli quand celle de l'appareil n'est pas proposée. */
export const DEFAULT_LOCALE: Locale = 'fr';

/** Balises BCP 47 pour `Intl` et la synthèse vocale. */
export const LOCALE_TAGS: Record<Locale, string> = { fr: 'fr-FR', en: 'en-US', es: 'es-ES' };

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/** Première langue proposée parmi celles de l'appareil (« es-MX » → es), sinon le français. */
export function resolveLocale(deviceLanguages: readonly (string | null | undefined)[]): Locale {
  for (const tag of deviceLanguages) {
    const language = tag?.toLowerCase().split(/[-_]/)[0];
    if (isLocale(language)) return language;
  }
  return DEFAULT_LOCALE;
}

let current: Locale = DEFAULT_LOCALE;
const listeners = new Set<() => void>();

export function getLocale(): Locale {
  return current;
}

export function setLocale(locale: Locale): void {
  if (locale === current) return;
  current = locale;
  for (const listener of listeners) listener();
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
