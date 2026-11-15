import type { CrewRaid, CrewSummary } from '@runmon/contracts';
import { ELEMENT_LABELS } from '@runmon/game-core';

/** Où en est le boss de la semaine, et ce qu'il reste à faire. */
export function raidText(raid: CrewRaid): string {
  const boss = `Boss ${ELEMENT_LABELS[raid.bossType]}`;
  if (raid.claimed) return `${boss} vaincu : récompense reçue. Nouveau boss lundi.`;
  if (raid.done) return `${boss} vaincu ! Prenez votre récompense.`;
  return `${boss} : ${raid.damage} / ${raid.hp} PV entamés. 10 points par km couru, 5 par duel ou assaut gagné.`;
}

export function raidRewardText(raid: CrewRaid): string {
  return `${raid.reward.foulees} Foulées et ${raid.reward.essences} Essences ${ELEMENT_LABELS[raid.bossType]}`;
}

export function crewSizeText(crew: Pick<CrewSummary, 'memberCount' | 'maxMembers'>): string {
  const members = crew.memberCount > 1 ? `${crew.memberCount} membres` : '1 membre';
  return crew.memberCount >= crew.maxMembers ? `${members} · complète` : members;
}
