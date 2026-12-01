/**
 * Cohortes de rétention (ADR 0031, stratégie § 5) : part des joueurs d'une cohorte
 * revenus exactement J+1, J+7 et J+30 après leur premier jour. Fonction pure.
 */
const DAY_MS = 24 * 3600 * 1000;
export const RETENTION_DAYS = [1, 7, 30] as const;

export interface PlayerDays {
  /** Jour du choix du starter (UTC, minuit). */
  firstDay: Date;
  /** Jours d'ouverture de l'app notés avec l'accord du joueur (UTC, minuit). */
  activeDays: readonly Date[];
}

export interface CohortRow {
  /** Lundi (UTC) de la semaine du premier jour. */
  week: string;
  players: number;
  /** Part de retour, ou `null` si la cohorte est trop récente pour ce jour. */
  retention: Record<(typeof RETENTION_DAYS)[number], number | null>;
}

function dayIndex(date: Date): number {
  return Math.floor(date.getTime() / DAY_MS);
}

function mondayOf(day: number): string {
  // Le 1er janvier 1970 était un jeudi : décalage de 3 jours pour tomber sur un lundi.
  const monday = day - ((day + 3) % 7);
  return new Date(monday * DAY_MS).toISOString().slice(0, 10);
}

export function retentionCohorts(players: readonly PlayerDays[], today: Date): CohortRow[] {
  const todayIndex = dayIndex(today);
  const byWeek = new Map<string, PlayerDays[]>();
  for (const player of players) {
    const week = mondayOf(dayIndex(player.firstDay));
    byWeek.set(week, [...(byWeek.get(week) ?? []), player]);
  }
  return [...byWeek.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([week, cohort]) => {
      const retention = Object.fromEntries(
        RETENTION_DAYS.map((n) => {
          // Seuls comptent les joueurs dont le jour J+n est déjà passé.
          const eligible = cohort.filter((p) => dayIndex(p.firstDay) + n < todayIndex);
          if (eligible.length === 0) return [n, null];
          const back = eligible.filter((p) => {
            const target = dayIndex(p.firstDay) + n;
            return p.activeDays.some((day) => dayIndex(day) === target);
          }).length;
          return [n, back / eligible.length];
        }),
      ) as CohortRow['retention'];
      return { week, players: cohort.length, retention };
    });
}

/** Tableau lisible dans un terminal. */
export function formatCohorts(rows: readonly CohortRow[]): string {
  const pct = (value: number | null) =>
    value === null ? '  —  ' : `${(value * 100).toFixed(1)} %`.padStart(7);
  const lines = ['Semaine      Joueurs    D1       D7       D30'];
  for (const row of rows) {
    lines.push(
      `${row.week}  ${String(row.players).padStart(7)}  ${pct(row.retention[1])}  ${pct(row.retention[7])}  ${pct(row.retention[30])}`,
    );
  }
  return lines.join('\n');
}
