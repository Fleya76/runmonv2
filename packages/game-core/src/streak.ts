const WEEK_MS = 7 * 24 * 3600 * 1000;
/** Le 5 janvier 1970 était un lundi : origine des semaines (UTC, du lundi au dimanche). */
const MONDAY_EPOCH_MS = 4 * 24 * 3600 * 1000;

/** Sorties minimales pour qu'une semaine compte comme active (specs 6.4). */
export const ACTIVE_WEEK_MIN_RUNS = 2;

export function weekIndex(timestampMs: number): number {
  return Math.floor((timestampMs - MONDAY_EPOCH_MS) / WEEK_MS);
}

/**
 * Nombre de semaines actives consécutives (au moins 2 sorties), en remontant
 * depuis la semaine en cours. La semaine en cours ne casse pas la série tant
 * qu'elle n'est pas terminée : on part de la précédente si elle n'est pas
 * encore active. Compter en semaines plutôt qu'en jours évite de pousser au
 * surentraînement.
 */
export function streakWeeks(activityStarts: readonly number[], nowMs: number): number {
  const perWeek = new Map<number, number>();
  for (const start of activityStarts) {
    const week = weekIndex(start);
    perWeek.set(week, (perWeek.get(week) ?? 0) + 1);
  }
  const isActive = (week: number) => (perWeek.get(week) ?? 0) >= ACTIVE_WEEK_MIN_RUNS;

  const current = weekIndex(nowMs);
  let week = isActive(current) ? current : current - 1;
  let streak = 0;
  while (isActive(week)) {
    streak += 1;
    week -= 1;
  }
  return streak;
}

/** Sorties commencées pendant la semaine en cours (UTC, du lundi au dimanche). */
export function runsThisWeek(activityStarts: readonly number[], nowMs: number): number {
  const current = weekIndex(nowMs);
  return activityStarts.filter((start) => weekIndex(start) === current).length;
}
