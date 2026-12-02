/**
 * Préchauffage du GPS avant la sortie, sans dépendance à React Native : l'écran
 * de départ écoute la position sans rien enregistrer, et « Démarrer » attend
 * une position que la sortie garderait (même seuil que `addLocation`).
 */
import { RULES } from '@runmon/game-core';

/** Au-delà, le joueur peut partir quand même : on ne bloque jamais un départ. */
export const GPS_FORCE_START_AFTER_MS = 15_000;

/**
 * - `searching` : pas encore de position assez précise ;
 * - `weak` : toujours rien après {@link GPS_FORCE_START_AFTER_MS}, départ possible quand même ;
 * - `ready` : la dernière position serait comptée.
 */
export type GpsReadiness = 'searching' | 'weak' | 'ready';

/** Précision de la dernière position reçue, `null` quand le système ne la donne pas. */
export interface GpsFix {
  accuracyM: number | null;
}

/** Même règle que la sortie : une précision inconnue est acceptée, au-delà du seuil elle est écartée. */
export function isAccurateFix(fix: GpsFix): boolean {
  return fix.accuracyM === null || fix.accuracyM <= RULES.track.maxAccuracyM;
}

export function gpsReadiness(lastFix: GpsFix | null, searchingForMs: number): GpsReadiness {
  if (lastFix && isAccurateFix(lastFix)) return 'ready';
  return searchingForMs >= GPS_FORCE_START_AFTER_MS ? 'weak' : 'searching';
}
