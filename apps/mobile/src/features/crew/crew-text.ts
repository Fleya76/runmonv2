import type { CrewRaid, CrewSummary } from '@runmon/contracts';
import { ELEMENT_LABELS, type ElementType, RARITIES, SPECIES } from '@runmon/game-core';

/** Où en est le boss de la semaine, et ce qu'il reste à faire. */
export function raidText(raid: CrewRaid): string {
  const boss = `Boss de type ${ELEMENT_LABELS[raid.bossType]}`;
  if (raid.claimed) return `${boss} vaincu : récompense reçue. Nouveau boss lundi.`;
  if (raid.done) return `${boss} vaincu ! Prenez votre récompense.`;
  return `${boss} : ${raid.damage} / ${raid.hp} PV entamés. 10 dégâts par km couru, 5 par duel ou assaut gagné.`;
}

export function raidRewardText(raid: CrewRaid): string {
  return `${raid.reward.foulees} Foulées et ${raid.reward.essences} Essences de type ${ELEMENT_LABELS[raid.bossType]}`;
}

export function crewSizeText(crew: Pick<CrewSummary, 'memberCount' | 'maxMembers'>): string {
  const members = crew.memberCount > 1 ? `${crew.memberCount} membres` : '1 membre';
  return crew.memberCount >= crew.maxMembers ? `${members} · complète` : members;
}

/** Dégâts au boss de la semaine (« 0 dégât », « 1 dégât », « 12 dégâts »). */
export function damageText(points: number): string {
  return points > 1 ? `${points} dégâts` : `${points} dégât`;
}

/** Ligne sous le nom d'un membre : sa créature active, puis sa part du boss. */
export function memberLine(member: {
  creatureName: string | null;
  level: number | null;
  raidPoints: number;
}): string {
  const creature =
    member.creatureName && member.level !== null
      ? `${member.creatureName} niv. ${member.level}`
      : 'Pas encore de compagnon';
  return `${creature} · ${damageText(member.raidPoints)} au boss`;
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
  return `Rejoins « ${crew.name} » sur RunMon : nos sorties font tomber un boss chaque semaine. Code d’équipe : ${crew.inviteCode} (${inviteLink(crew.inviteCode)})`;
}
