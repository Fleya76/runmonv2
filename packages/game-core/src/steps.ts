import { RULES } from './rules.js';

const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** Pas comptés par le téléphone pendant une heure (UTC, à l'heure pile). */
export interface StepHour {
  hourStartMs: number;
  count: number;
}

/** Intervalle d'une sortie acceptée, en millisecondes. */
export interface ActivitySpan {
  startedAt: number;
  endedAt: number;
}

/** Nombre de pas d'une heure, ramené à une valeur plausible (ADR 0028). */
export function clampHourSteps(count: number): number {
  if (!Number.isFinite(count)) return 0;
  return Math.min(RULES.steps.maxPerHour, Math.max(0, Math.floor(count)));
}

/**
 * Une heure n'est acceptée que si elle commence pile à l'heure et appartient au
 * jour UTC courant ou à la veille, sans être dans le futur.
 */
export function isAcceptedStepHour(hourStartMs: number, nowMs: number): boolean {
  if (!Number.isInteger(hourStartMs) || hourStartMs % HOUR_MS !== 0) return false;
  const yesterdayStart = (Math.floor(nowMs / DAY_MS) - 1) * DAY_MS;
  return hourStartMs >= yesterdayStart && hourStartMs <= nowMs;
}

/** Une heure qui chevauche une sortie ne compte pas : ses pas sont déjà payés par la sortie. */
export function overlapsActivity(
  hourStartMs: number,
  activities: readonly ActivitySpan[],
): boolean {
  const hourEnd = hourStartMs + HOUR_MS;
  return activities.some(
    (activity) => activity.startedAt < hourEnd && activity.endedAt > hourStartMs,
  );
}

/** Pas d'un ensemble d'heures qui rapportent de l'XP : heures sans sortie, plafonnées. */
export function eligibleSteps(
  hours: readonly StepHour[],
  activities: readonly ActivitySpan[],
): number {
  return hours
    .filter((hour) => !overlapsActivity(hour.hourStartMs, activities))
    .reduce((total, hour) => total + clampHourSteps(hour.count), 0);
}

/** XP due pour les pas éligibles d'un jour, bornée par le sous-plafond des pas. */
export function stepsXpDue(steps: number): number {
  const xp = Math.floor(Math.max(0, steps) / RULES.steps.stepsPerXp);
  return Math.min(RULES.steps.dailyXpCap, xp);
}

/**
 * XP encore à accorder pour un jour : la différence entre l'XP due et celle déjà
 * accordée. Jamais négative, même si des heures sont sorties du compte depuis
 * (sortie importée après coup) : l'XP déjà accordée reste acquise.
 */
export function stepsXpToGrant(steps: number, alreadyGranted: number): number {
  return Math.max(0, stepsXpDue(steps) - Math.max(0, alreadyGranted));
}
