/**
 * Rythme de la séquence d'évolution (docs/design/direction-artistique.md § 5) :
 * l'ancienne forme alterne avec la silhouette de la nouvelle, de plus en plus vite,
 * puis un flash révèle la nouvelle forme. Des images franches, jamais d'interpolation.
 */

/** Durée de chaque image d'alternance (ms) : elle raccourcit jusqu'au flash. */
export const MORPH_FRAMES_MS: readonly number[] = [
  320, 280, 240, 200, 170, 140, 110, 90, 70, 60, 50, 40, 40, 40,
];

/** Le flash blanc : deux images, pleine puis atténuée. */
export const FLASH_FRAMES_MS: readonly number[] = [90, 90];

export type EvolutionStage = 'morph' | 'flash' | 'revealed';

export type EvolutionStep = {
  /** Instant de l'étape depuis le début de la séquence. */
  atMs: number;
  stage: EvolutionStage;
  /** Pendant l'alternance : la silhouette de la nouvelle forme est visible. */
  showNext: boolean;
  /** Pendant le flash : image pleine (`true`) ou atténuée. */
  flashFull: boolean;
};

/** Dernière étape : la nouvelle forme, visible (aussi l'arrivée d'un toucher « passer »). */
export function revealedStep(atMs: number): EvolutionStep {
  return { atMs, stage: 'revealed', showNext: true, flashFull: false };
}

/**
 * Toutes les étapes, dans l'ordre, la première à 0 ms et la dernière révélée. Avec
 * le mouvement réduit, une seule : la nouvelle forme, révélée tout de suite.
 */
export function evolutionSteps(reduceMotion: boolean): [EvolutionStep, ...EvolutionStep[]] {
  if (reduceMotion) return [revealedStep(0)];
  const morph: EvolutionStep[] = [];
  let at = 0;
  MORPH_FRAMES_MS.forEach((duration, index) => {
    morph.push({ atMs: at, stage: 'morph', showNext: index % 2 === 1, flashFull: false });
    at += duration;
  });
  FLASH_FRAMES_MS.forEach((duration, index) => {
    morph.push({ atMs: at, stage: 'flash', showNext: true, flashFull: index === 0 });
    at += duration;
  });
  const [first = revealedStep(at), ...rest] = morph;
  return [first, ...rest, revealedStep(at)];
}
