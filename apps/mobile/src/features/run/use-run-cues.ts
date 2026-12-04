import * as Speech from 'expo-speech';
import { useEffect, useRef } from 'react';
import { getLocale, LOCALE_TAGS } from '@/shared/i18n/locale';
import { runCues } from './run-cues';

/**
 * Dit à voix haute les kilomètres franchis pendant la sortie, pour suivre le jeu
 * sans regarder le téléphone. `distanceM` vaut `null` hors sortie : le compteur
 * repart de zéro à la suivante.
 */
export function useRunCues(distanceM: number | null, elapsedS: number, enabled: boolean): void {
  const announcedM = useRef(0);

  useEffect(() => {
    if (distanceM === null) {
      announcedM.current = 0;
      return;
    }
    const cues = runCues(announcedM.current, distanceM, elapsedS);
    // Avancé même en silence : réactiver le son n'annonce pas les kilomètres déjà passés.
    announcedM.current = Math.max(announcedM.current, distanceM);
    if (enabled && cues.length > 0)
      Speech.speak(cues.join(' '), { language: LOCALE_TAGS[getLocale()] });
  }, [distanceM, elapsedS, enabled]);

  // Fin de l'écran : une phrase en cours s'arrête.
  useEffect(() => () => void Speech.stop(), []);
}
