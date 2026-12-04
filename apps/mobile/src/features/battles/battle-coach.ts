import type { Battle, BattleFighterDto } from '@runmon/contracts';
import {
  ELEMENT_TYPES,
  type ElementType,
  findMove,
  findSpecies,
  roleOf,
  typeMultiplier,
} from '@runmon/game-core';
import { gameVocabulary, moveText } from '../../shared/i18n/game';
import { pick } from '../../shared/i18n/messages';
import { battleMessages } from './i18n';

/**
 * Tutoriel de combat : un conseil adapté à la situation du tour, pour apprendre
 * en jouant. Une seule phrase à la fois, la plus utile ; `null` quand il n'y a
 * rien de mieux à dire que l'aide générale.
 */
export function coachTip(battle: Battle): string | null {
  if (battle.status !== 'active') return null;
  const mine = battle.sides.a;
  const me = mine.fighters[mine.active];
  const foe = battle.sides.b.fighters[battle.sides.b.active];
  if (!me || !foe) return null;
  const t = pick(battleMessages).coach;
  const elements = gameVocabulary().elements;
  const foeType = typeOf(foe);
  const bench = mine.fighters.filter((fighter, index) => index !== mine.active && fighter.hp > 0);
  const strongOnBench = foeType
    ? bench.find((fighter) => {
        const type = typeOf(fighter);
        return type !== null && typeMultiplier(type, foeType) > 1;
      })
    : undefined;

  if (battle.expecting === 'replace') {
    return strongOnBench && foeType
      ? t.sendStrong(nameOf(strongOnBench), elements[foeType])
      : t.pickFittest;
  }
  if (battle.expecting !== 'action') return null;

  if (battle.mode === 'wild' && battle.captureChance >= 0.5) {
    return t.capture(Math.round(battle.captureChance * 100));
  }
  if (me.hp / me.maxHp < 0.3 && bench.some((fighter) => fighter.hp / fighter.maxHp > 0.5)) {
    return t.weakening;
  }

  const myType = typeOf(me);
  // La plus puissante des capacités efficaces que le Souffle permet.
  const effective = foeType
    ? me.moves
        .map((id) => findMove(id))
        .filter((move) => {
          const type = move?.type ?? myType;
          return (
            move !== undefined &&
            move.power > 0 &&
            move.breathCost <= me.breath &&
            type !== null &&
            typeMultiplier(type, foeType) > 1
          );
        })
        .sort((x, y) => (y?.power ?? 0) - (x?.power ?? 0))[0]
    : undefined;
  if (effective && foeType) {
    return t.effective(moveText(effective.id)?.name ?? effective.name, elements[foeType]);
  }

  if (myType && foeType && typeMultiplier(myType, foeType) < 1 && strongOnBench) {
    return t.resisted(elements[foeType], nameOf(strongOnBench));
  }

  const tooExpensive = me.moves
    .map((id) => findMove(id))
    .find((move) => move !== undefined && move.power > 0 && move.breathCost > me.breath);
  if (tooExpensive && battle.turn <= 3) {
    return t.tooExpensive(
      moveText(tooExpensive.id)?.name ?? tooExpensive.name,
      tooExpensive.breathCost,
      me.breath,
    );
  }

  if (battle.turn === 0) {
    const role = gameVocabulary().roles[roleOf(foe.speciesId)];
    return t.role(role.name, lowerFirst(role.passive));
  }
  return null;
}

/**
 * Conseil après une défaite : quel type aurait mieux frappé l'adversaire.
 * `null` quand il n'y a pas de défaite ou rien de précis à dire.
 */
export function defeatTip(battle: Battle): string | null {
  if (battle.status !== 'finished' || battle.result !== 'lost') return null;
  const foe = battle.sides.b.fighters[battle.sides.b.active];
  const foeType = foe ? typeOf(foe) : null;
  if (!foe || !foeType) return null;
  const elements = gameVocabulary().elements;
  const counters = ELEMENT_TYPES.filter((type) => typeMultiplier(type, foeType) > 1).map(
    (type) => elements[type],
  );
  if (counters.length === 0) return null;
  return pick(battleMessages).coach.defeat(nameOf(foe), elements[foeType], joinOr(counters));
}

function joinOr(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${pick(battleMessages).coach.or} ${items.at(-1) ?? ''}`;
}

function typeOf(fighter: BattleFighterDto): ElementType | null {
  return findSpecies(fighter.speciesId)?.type ?? null;
}

function nameOf(fighter: BattleFighterDto): string {
  return findSpecies(fighter.speciesId)?.name ?? pick(battleMessages).coach.another;
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
