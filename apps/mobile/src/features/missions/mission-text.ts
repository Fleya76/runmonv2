import type { Mission, WeeklyMission, WeeklyMissions } from '@runmon/contracts';
import { formatDistance, formatNumber } from '../../shared/lib/format';

/** « 1,2 km / 3 km » pour une distance, « 1 / 3 » sinon. */
export function missionProgressText(mission: Mission): string {
  if (mission.kind === 'run') {
    return `${formatDistance(mission.progress)} / ${formatDistance(mission.target)}`;
  }
  return `${formatNumber(mission.progress)} / ${formatNumber(mission.target)}`;
}

export function missionRewardText(mission: Mission): string {
  return `+${formatNumber(mission.reward.foulees)} Foulées · +${formatNumber(mission.reward.xp)} XP`;
}

/** Distance pour les missions de kilomètres, compteur sinon. */
export function weeklyProgressText(mission: WeeklyMission): string {
  if (mission.missionId.startsWith('week-move')) {
    return `${formatDistance(mission.progress)} / ${formatDistance(mission.target)}`;
  }
  return `${formatNumber(mission.progress)} / ${formatNumber(mission.target)}`;
}

export function chestText(chest: WeeklyMissions['chest']): string {
  if (chest.claimed) return 'Coffre ouvert. Le prochain arrive lundi.';
  if (chest.ready) return 'Coffre prêt à ouvrir !';
  const left = chest.needed - chest.completed;
  return left > 1
    ? `Encore ${left} missions de la semaine à terminer pour l’ouvrir.`
    : 'Encore 1 mission de la semaine à terminer pour l’ouvrir.';
}

/**
 * Quêtes de course d'abord (ordre stable sinon) : l'accueil met en avant ce que
 * la prochaine sortie fait avancer.
 */
export function runFirst<T extends { kind: 'run' | 'home' }>(items: readonly T[]): T[] {
  return [
    ...items.filter((item) => item.kind === 'run'),
    ...items.filter((item) => item.kind !== 'run'),
  ];
}

/**
 * Quêtes du jour à montrer d'emblée (ADR 0035) : celles qui ont une récompense à
 * prendre, plus la première encore à faire. Les autres sont un bonus, repliées :
 * le Camp ne doit pas devenir une liste de corvées quotidiennes.
 */
export function splitDailyMissions<T extends { completed: boolean; claimed: boolean }>(
  ordered: readonly T[],
): { shown: T[]; folded: T[] } {
  const firstOpen = ordered.find((mission) => !mission.completed && !mission.claimed);
  const shown = ordered.filter(
    (mission) => (mission.completed && !mission.claimed) || mission === firstOpen,
  );
  return { shown, folded: ordered.filter((mission) => !shown.includes(mission)) };
}

/** Quêtes de course pas encore terminées (jour et semaine). */
export function openRunMissions(
  missions:
    | {
        items: readonly { kind: 'run' | 'home'; completed: boolean }[];
        weekly: { items: readonly { kind: 'run' | 'home'; completed: boolean }[] };
      }
    | undefined,
): number {
  if (!missions) return 0;
  const open = (item: { kind: 'run' | 'home'; completed: boolean }) =>
    item.kind === 'run' && !item.completed;
  return missions.items.filter(open).length + missions.weekly.items.filter(open).length;
}

/**
 * Quêtes de la semaine sous leur coffre : celles à réclamer restent visibles,
 * les autres se replient (le coffre dit déjà où en est la semaine).
 */
export function splitWeeklyMissions(items: readonly WeeklyMission[]): {
  shown: WeeklyMission[];
  folded: WeeklyMission[];
} {
  const ordered = runFirst(items);
  return {
    shown: ordered.filter((mission) => mission.completed && !mission.claimed),
    folded: ordered.filter((mission) => !mission.completed || mission.claimed),
  };
}
