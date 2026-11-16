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
