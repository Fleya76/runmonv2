import { useSyncExternalStore } from 'react';
import { getLocale, type Locale, subscribeLocale } from './locale';

/**
 * Même forme que le dictionnaire français : mêmes clés, et des fonctions aux mêmes
 * paramètres là où le texte varie (valeurs insérées, pluriels). Une traduction
 * manquante ou mal formée est une erreur de compilation.
 */
export type Translation<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => string
    ? (...args: A) => string
    : T[K] extends string
      ? string
      : T[K] extends readonly string[]
        ? readonly string[]
        : Translation<T[K]>;
};

export type Messages<T> = Record<Locale, T>;

/**
 * Textes d'une fonctionnalité, rangés à côté d'elle. Le français est la source ;
 * l'anglais et l'espagnol doivent en reprendre exactement la forme.
 */
export function defineMessages<T extends object>(messages: {
  fr: T;
  en: Translation<T>;
  es: Translation<T>;
}): Messages<T> {
  return messages as Messages<T>;
}

/** Textes dans la langue courante, hors composant (fonctions de texte, notifications…). */
export function pick<T>(messages: Messages<T>, locale: Locale = getLocale()): T {
  return messages[locale];
}

export function useLocale(): Locale {
  return useSyncExternalStore(subscribeLocale, getLocale, getLocale);
}

/** Textes dans la langue courante, dans un composant. */
export function useMessages<T>(messages: Messages<T>): T {
  return messages[useLocale()];
}
