/**
 * Ce que rapporte une synchronisation de pas (ADR 0028). Fonction pure : les heures,
 * les sorties et l'XP déjà accordée sont lues par l'application sous le verrou du joueur.
 */
import {
  type ActivitySpan,
  eligibleSteps,
  type StepHour,
  stepsXpToGrant,
  utcDayIndex,
} from '@runmon/game-core';

const DAY_MS = 24 * 3600 * 1000;

/** Préfixe des clés du registre pour les pas d'un jour UTC. */
export function stepsKeyPrefix(day: number): string {
  return `steps:${day}:`;
}

/**
 * Clé d'un crédit : l'XP déjà accordée pour ce jour, lue sous le verrou. Chaque crédit
 * l'augmente, donc deux crédits n'ont jamais la même clé ; une requête rejouée ne doit
 * plus rien et n'écrit rien.
 */
export function stepsCreditKey(day: number, alreadyGranted: number): string {
  return `${stepsKeyPrefix(day)}${alreadyGranted}`;
}

/** Jours dont les pas sont encore crédités : la veille, puis aujourd'hui (UTC). */
export function creditableDays(nowMs: number): number[] {
  const today = utcDayIndex(nowMs);
  return [today - 1, today];
}

export interface DaySteps {
  day: number;
  /** Pas éligibles du jour : heures sans sortie, chacune plafonnée. */
  steps: number;
}

/** Pas éligibles d'un jour UTC, à partir de toutes les heures et sorties connues. */
export function stepsOfDay(
  day: number,
  hours: readonly StepHour[],
  activities: readonly ActivitySpan[],
): DaySteps {
  const start = day * DAY_MS;
  const ofDay = hours.filter(
    (hour) => hour.hourStartMs >= start && hour.hourStartMs < start + DAY_MS,
  );
  return { day, steps: eligibleSteps(ofDay, activities) };
}

/** XP à demander pour un jour, compte tenu de celle déjà accordée. */
export function stepsCreditFor(daySteps: DaySteps, alreadyGranted: number): number {
  return stepsXpToGrant(daySteps.steps, alreadyGranted);
}
