import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';

const KEY = 'runmon.battle-coach';
/** Gardé en mémoire : chaque écran de combat ne relit pas le stockage. */
let cached: boolean | null = null;

/**
 * Conseils du tutoriel de combat, actifs par défaut. Le choix reste sur
 * l'appareil : c'est un confort d'affichage, pas une donnée de jeu.
 */
export function useBattleCoach(): { enabled: boolean; setEnabled: (on: boolean) => void } {
  const [enabled, setState] = useState(cached ?? true);

  useEffect(() => {
    if (cached !== null) return;
    SecureStore.getItemAsync(KEY)
      .then((value) => {
        cached = value !== 'off';
        setState(cached);
      })
      .catch(() => {
        // Stockage illisible : les conseils restent affichés.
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
