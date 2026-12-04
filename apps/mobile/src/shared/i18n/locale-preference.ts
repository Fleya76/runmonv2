import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';
import { isLocale, type Locale, resolveLocale, setLocale } from './locale';

const KEY = 'runmon.locale';

/** Langue choisie dans le Profil, ou `system` pour suivre celle de l'appareil. */
export type LocalePreference = Locale | 'system';

let preference: LocalePreference = 'system';

function deviceLocale(): Locale {
  try {
    return resolveLocale(getLocales().map((locale) => locale.languageTag));
  } catch {
    // Module natif absent (client de développement à reconstruire) : français.
    return resolveLocale([]);
  }
}

function apply(next: LocalePreference): void {
  preference = next;
  setLocale(next === 'system' ? deviceLocale() : next);
}

/** Au démarrage, avant le premier écran : la langue retenue, sinon celle de l'appareil. */
export async function restoreLocale(): Promise<void> {
  let stored: string | null = null;
  try {
    stored = await SecureStore.getItemAsync(KEY);
  } catch {
    // Stockage illisible : langue de l'appareil.
  }
  apply(isLocale(stored) ? stored : 'system');
}

/** `true` une fois la langue restaurée (ou en échec : la langue de l'appareil s'applique). */
export function useRestoredLocale(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void restoreLocale().finally(() => setReady(true));
  }, []);
  return ready;
}

export function useLocalePreference(): {
  preference: LocalePreference;
  setPreference: (next: LocalePreference) => void;
} {
  const [state, setState] = useState(preference);

  const setPreference = useCallback((next: LocalePreference) => {
    setState(next);
    apply(next);
    const saved =
      next === 'system' ? SecureStore.deleteItemAsync(KEY) : SecureStore.setItemAsync(KEY, next);
    saved.catch(() => {
      // Non retenu au prochain lancement : sans gravité.
    });
  }, []);

  return { preference: state, setPreference };
}
