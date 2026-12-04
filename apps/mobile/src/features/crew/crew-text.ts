import type { CrewRaid, CrewSummary } from '@runmon/contracts';
import { type ElementType, RARITIES, SPECIES } from '@runmon/game-core';
import { gameVocabulary } from '../../shared/i18n/game';
import { pick } from '../../shared/i18n/messages';
import { crewMessages } from './i18n';

/** Où en est le boss de la semaine, et ce qu'il reste à faire. */
export function raidText(raid: CrewRaid): string {
  const t = pick(crewMessages);
  const boss = t.boss(gameVocabulary().elements[raid.bossType]);
  if (raid.claimed) return t.raidClaimed(boss);
  if (raid.done) return t.raidDone(boss);
  return t.raidProgress(boss, raid.damage, raid.hp);
}

export function raidRewardText(raid: CrewRaid): string {
  return pick(crewMessages).raidReward(
    raid.reward.foulees,
    raid.reward.essences,
    gameVocabulary().elements[raid.bossType],
  );
}

export function crewSizeText(crew: Pick<CrewSummary, 'memberCount' | 'maxMembers'>): string {
  const t = pick(crewMessages);
  const members = t.members(crew.memberCount);
  return crew.memberCount >= crew.maxMembers ? t.full(members) : members;
}

/** Dégâts au boss de la semaine (« 0 dégât », « 1 dégât », « 12 dégâts »). */
export function damageText(points: number): string {
  return pick(crewMessages).damage(points);
}

/** Ligne sous le nom d'un membre : sa créature active, puis sa part du boss. */
export function memberLine(member: {
  creatureName: string | null;
  level: number | null;
  raidPoints: number;
}): string {
  const t = pick(crewMessages);
  const creature =
    member.creatureName && member.level !== null
      ? t.creatureLevel(member.creatureName, member.level)
      : t.noCompanion;
  return t.memberLine(creature, damageText(member.raidPoints));
}

/**
 * Créature qui incarne le boss de la semaine : la plus rare de son type, hors
 * légendaires (réservés aux saisons), parmi celles que `usable` accepte (celles
 * qui ont un sprite, côté écran). `null` si aucune ne convient.
 */
export function raidBossSpeciesId(
  type: ElementType,
  usable: (speciesId: string) => boolean = () => true,
): string | null {
  const candidates = SPECIES.filter(
    (species) => species.type === type && species.rarity !== 'legendary' && usable(species.id),
  );
  const rank = (rarity: (typeof RARITIES)[number]) => RARITIES.indexOf(rarity);
  const boss = candidates.reduce<(typeof candidates)[number] | null>(
    (best, species) => (best === null || rank(species.rarity) > rank(best.rarity) ? species : best),
    null,
  );
  return boss?.id ?? null;
}

/** Lien profond d'invitation : il ouvre l'équipe dans l'app (route `join-crew`). */
export function inviteLink(code: string): string {
  return `runmon://join-crew?code=${encodeURIComponent(code)}`;
}

/** Message partagé par un membre pour faire venir son club (ADR 0034). */
export function inviteMessage(crew: { name: string; inviteCode: string }): string {
  return pick(crewMessages).inviteMessage(crew.name, crew.inviteCode, inviteLink(crew.inviteCode));
}
