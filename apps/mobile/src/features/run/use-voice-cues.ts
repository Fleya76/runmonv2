import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';

const KEY = 'runmon.voice-cues';
/** Gardé en mémoire : chaque ouverture de l'écran Courir ne relit pas le stockage. */
let cached: boolean | null = null;

/**
 * Annonces vocales pendant la sortie, actives par défaut. Réglées avant de
 * ranger le téléphone, et retenues d'une sortie à l'autre sur l'appareil.
 */
export function useVoiceCues(): { enabled: boolean; setEnabled: (on: boolean) => void } {
  const [enabled, setState] = useState(cached ?? true);

  useEffect(() => {
    if (cached !== null) return;
    SecureStore.getItemAsync(KEY)
      .then((value) => {
        cached = value !== 'off';
        setState(cached);
      })
      .catch(() => {
        // Stockage illisible : les annonces restent actives.
      });
  }, []);

  const setEnabled = useCallback((on: boolean) => {
    cached = on;
    setState(on);
    SecureStore.setItemAsync(KEY, on ? 'on' : 'off').catch(() => {
      // Non retenu au prochain lancement : sans gravité.
    });
  }, []);

  return { enabled, setEnabled };
}
