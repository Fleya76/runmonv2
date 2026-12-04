import type { Battle, BattleEventDto, BattleSide } from '@runmon/contracts';
import { findMove, findSpecies, typeMultiplier } from '@runmon/game-core';
import { gameVocabulary, moveText } from '../../shared/i18n/game';
import { pick } from '../../shared/i18n/messages';
import { battleMessages } from './i18n';

export function moveName(moveId: string): string {
  return moveText(moveId)?.name ?? moveId;
}

/** Nom affiché d'une créature du combat ; l'adversaire est « sauvage » ou « défenseur ». */
export function fighterName(battle: Battle, side: BattleSide, index: number): string {
  const fighter = battle.sides[side].fighters[index];
  const name = fighter ? (findSpecies(fighter.speciesId)?.name ?? fighter.speciesId) : '?';
  if (side === 'a') return name;
  const t = pick(battleMessages).names;
  if (battle.perspective === 'defender') return t.attacker(name);
  if (battle.mode === 'duel') return t.rival(name);
  return battle.mode === 'wild' ? t.wild(name) : t.defender(name);
}

function percent(value: number): string {
  return pick(battleMessages).percent(Math.round(value * 100));
}

/**
 * Phrase d'un évènement du journal, ou `null` s'il n'a rien à raconter (la
 * fin du combat est annoncée à part).
 */
export function describeEvent(battle: Battle, event: BattleEventDto): string | null {
  const other: BattleSide = event.kind !== 'end' && event.side === 'a' ? 'b' : 'a';
  const messages = pick(battleMessages);
  const t = messages.events;
  const name = (side: BattleSide, index: number) => fighterName(battle, side, index);
  switch (event.kind) {
    case 'switch':
      return t.switch(name(event.side, event.to));
    case 'move':
      return t.move(name(event.side, event.fighter), moveName(event.move));
    case 'cramp':
      return t.cramp(name(event.side, event.fighter));
    case 'dodge':
      return t.dodge(name(event.side, event.fighter));
    case 'damage': {
      const target = name(event.side, event.fighter);
      if (event.source === 'burn') return t.burn(target, event.amount);
      const notes = [
        event.crit ? t.crit : null,
        event.effectiveness > 1 ? t.strong : null,
        event.effectiveness < 1 ? t.weak : null,
      ].filter((note) => note !== null);
      return [...notes, t.damage(target, event.amount)].join(' ');
    }
    case 'heal':
      return t.heal(name(event.side, event.fighter), event.amount);
    case 'stage':
      return t.stage(messages.stats[event.stat], name(event.side, event.fighter), event.delta > 0);
    case 'status':
      return t.status(name(event.side, event.fighter), messages.statuses[event.status]);
    case 'status-end':
      return t.statusEnd(name(event.side, event.fighter), gameVocabulary().statuses[event.status]);
    case 'breath':
      return t.breath(name(event.side, event.fighter), event.amount);
    case 'dodge-up':
      return t.dodgeUp(name(event.side, event.fighter), event.turns);
    case 'ko':
      return t.ko(name(event.side, event.fighter));
    case 'capture': {
      const target = name(other, battle.sides[other].active);
      return event.success
        ? t.captured(percent(event.chance), target)
        : t.broke(target, percent(event.chance));
    }
    case 'forfeit':
      return event.side === 'a' ? t.youFlee : t.flees(name('b', 0));
    case 'end':
      return null;
  }
}

/** Phrases de tout le combat, tour par tour (journal consultable). */
export function journalTurns(battle: Battle): { turn: number; lines: string[] }[] {
  const turns: { turn: number; lines: string[] }[] = [];
  for (const event of battle.events) {
    const line = describeEvent(battle, event);
    if (line === null) continue;
    const current = turns.at(-1);
    if (current && current.turn === event.turn) current.lines.push(line);
    else turns.push({ turn: event.turn, lines: [line] });
  }
  return turns;
}

/** Efficacité d'une capacité contre l'adversaire actif. */
export type Matchup = 'strong' | 'weak' | 'neutral';

/**
 * Efficacité d'une capacité offensive de la créature active du joueur contre
 * l'adversaire actif ; `null` pour une capacité de soutien ou une espèce inconnue.
 */
export function moveMatchup(battle: Battle, moveId: string): Matchup | null {
  const me = battle.sides.a.fighters[battle.sides.a.active];
  const foe = battle.sides.b.fighters[battle.sides.b.active];
  const move = findMove(moveId);
  if (!me || !foe || !move || move.power <= 0) return null;
  const type = move.type ?? findSpecies(me.speciesId)?.type;
  const foeType = findSpecies(foe.speciesId)?.type;
  if (!type || !foeType) return null;
  const multiplier = typeMultiplier(type, foeType);
  if (multiplier > 1) return 'strong';
  return multiplier < 1 ? 'weak' : 'neutral';
}

/** Phrases du dernier tour joué : ce que l'écran annonce après chaque action. */
export function lastTurnLines(battle: Battle): string[] {
  const last = battle.events.at(-1);
  if (!last) return [];
  return battle.events
    .filter((event) => event.turn === last.turn)
    .map((event) => describeEvent(battle, event))
    .filter((line) => line !== null);
}

function resultMessages(battle: Battle) {
  const t = pick(battleMessages).results;
  if (battle.mode === 'assault') {
    return battle.perspective === 'defender' ? t.assaultDefense : t.assault;
  }
  if (battle.mode === 'duel') {
    return battle.perspective === 'defender' ? t.duelDefense : t.duel;
  }
  if (battle.perspective === 'defender') return t.defense;
  return battle.mode === 'siege' ? t.siege : t.wild;
}

/** Phrase de fin de combat, selon le mode et l'issue ; `null` tant qu'il continue. */
export function resultMessage(battle: Battle, opponentName: string): string | null {
  if (!battle.result) return null;
  const messages = resultMessages(battle);
  return messages[battle.result](opponentName);
}

/** Issue favorable au joueur (ton de la bannière de fin). */
export function isVictory(battle: Battle): boolean {
  return battle.result === 'captured' || battle.result === 'won';
}

/** Créatures du joueur encore debout, hors celle qui combat. */
export function benchOf(
  battle: Battle,
): { index: number; speciesId: string; hp: number; maxHp: number }[] {
  return battle.sides.a.fighters
    .map((fighter, index) => ({
      index,
      speciesId: fighter.speciesId,
      hp: fighter.hp,
      maxHp: fighter.maxHp,
    }))
    .filter((fighter) => fighter.index !== battle.sides.a.active && fighter.hp > 0);
}
