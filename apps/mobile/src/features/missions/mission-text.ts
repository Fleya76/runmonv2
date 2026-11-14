import type { Mission } from '@runmon/contracts';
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
