import { RULES } from './rules.js';
const WEEK_MS = 7 * 24 * 3600 * 1000;
/** Le 5 janvier 1970 était un lundi : origine des semaines (UTC, du lundi au dimanche). */
const MONDAY_EPOCH_MS = 4 * 24 * 3600 * 1000;

/** Sorties minimales pour qu'une semaine compte comme active (specs 6.4). */
export const ACTIVE_WEEK_MIN_RUNS = 2;

export function weekIndex(timestampMs: number): number {
  return Math.floor((timestampMs - MONDAY_EPOCH_MS) / WEEK_MS);
}

/** Série de semaines actives, et semaines de repos en réserve. */
export interface StreakState {
  weeks: number;
  /** Semaines de repos disponibles : la prochaine semaine manquée ne casse pas la série. */
  restWeeks: number;
  /** La semaine qui vient de finir a été protégée par une semaine de repos : à annoncer. */
  restWeekUsed: boolean;
}

/**
 * Série de semaines actives (au moins 2 sorties), rejouée semaine par semaine.
 * Compter en semaines plutôt qu'en jours évite de pousser au surentraînement.
 *
 * Semaine de repos (ADR 0035) : 4 semaines actives d'affilée en donnent une, une
 * au plus en réserve. Une semaine manquée la consomme au lieu de remettre la
 * série à zéro ; elle ne compte pas comme semaine active. La semaine en cours ne
 * casse jamais la série tant qu'elle n'est pas terminée, et ne donne une semaine
 * de repos qu'une fois finie.
 */
export function streakState(activityStarts: readonly number[], nowMs: number): StreakState {
  const perWeek = new Map<number, number>();
  for (const start of activityStarts) {
    const week = weekIndex(start);
    perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
  }
  const isActive = (week: number) => (perWeek.get(week) ?? 0) >= ACTIVE_WEEK_MIN_RUNS;
  const current = weekIndex(nowMs);
  const { restWeekEveryActiveWeeks, maxRestWeeks } = RULES.streak;

  let weeks = 0;
  let restWeeks = 0;
  let sinceReward = 0;
  let protectedWeek: number | null = null;
  const first = Math.min(current, ...perWeek.keys());
  for (let week = first; week < current; week += 1) {
    if (isActive(week)) {
      weeks += 1;
      sinceReward += 1;
      if (sinceReward >= restWeekEveryActiveWeeks) {
        restWeeks = Math.min(maxRestWeeks, restWeeks + 1);
        sinceReward = 0;
      }
    } else if (weeks > 0 && restWeeks > 0) {
      restWeeks -= 1;
      protectedWeek = week;
    } else {
      weeks = 0;
      sinceReward = 0;
    }
  }
  if (isActive(current)) weeks += 1;
  return { weeks, restWeeks, restWeekUsed: weeks > 0 && protectedWeek === current - 1 };
}

/** Nombre de semaines de la série (voir `streakState`). */
export function streakWeeks(activityStarts: readonly number[], nowMs: number): number {
  return streakState(activityStarts, nowMs).weeks;
}

/** Sorties commencées pendant la semaine en cours (UTC, du lundi au dimanche). */
export function runsThisWeek(activityStarts: readonly number[], nowMs: number): number {
  const current = weekIndex(nowMs);
  return activityStarts.filter((start) => weekIndex(start) === current).length;
}
