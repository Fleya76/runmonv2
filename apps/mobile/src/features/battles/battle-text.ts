import type { Battle, BattleEventDto, BattleSide } from '@runmon/contracts';
import { findMove, findSpecies, STATUS_RULES, typeMultiplier } from '@runmon/game-core';

const STAT_SHORT = { atk: 'ATQ', def: 'DEF', spd: 'VIT' } as const;

const STATUS_SENTENCES = {
  burn: 'est brûlé',
  winded: 'est essoufflé',
  cramp: 'a une crampe',
  soaked: 'est trempé',
} as const;

export function moveName(moveId: string): string {
  return findMove(moveId)?.name ?? moveId;
}

/** Nom affiché d'une créature du combat ; l'adversaire est « sauvage » ou « défenseur ». */
export function fighterName(battle: Battle, side: BattleSide, index: number): string {
  const fighter = battle.sides[side].fighters[index];
  const name = fighter ? (findSpecies(fighter.speciesId)?.name ?? fighter.speciesId) : '?';
  if (side === 'a') return name;
  if (battle.perspective === 'defender') return `${name} (assaillant)`;
  if (battle.mode === 'duel') return `${name} (adverse)`;
  return battle.mode === 'wild' ? `${name} sauvage` : `${name} (défenseur)`;
}

function percent(value: number): string {
  return `${Math.round(value * 100)} %`;
}

/**
 * Phrase d'un évènement du journal, ou `null` s'il n'a rien à raconter (la
 * fin du combat est annoncée à part).
 */
export function describeEvent(battle: Battle, event: BattleEventDto): string | null {
  const other: BattleSide = event.kind !== 'end' && event.side === 'a' ? 'b' : 'a';
  switch (event.kind) {
    case 'switch':
      return `${fighterName(battle, event.side, event.to)} entre en jeu.`;
    case 'move':
      return `${fighterName(battle, event.side, event.fighter)} utilise ${moveName(event.move)}.`;
    case 'cramp':
      return `${fighterName(battle, event.side, event.fighter)} a une crampe et ne peut pas agir.`;
    case 'dodge':
      return `${fighterName(battle, event.side, event.fighter)} esquive !`;
    case 'damage': {
      const name = fighterName(battle, event.side, event.fighter);
      if (event.source === 'burn') return `${name} souffre de sa brûlure (−${event.amount} PV).`;
      const notes = [
        event.crit ? 'Coup critique !' : null,
        event.effectiveness > 1 ? 'C’est très efficace.' : null,
        event.effectiveness < 1 ? 'Ce n’est pas très efficace.' : null,
      ].filter((note) => note !== null);
      return [...notes, `${name} perd ${event.amount} PV.`].join(' ');
    }
    case 'heal':
      return `${fighterName(battle, event.side, event.fighter)} récupère ${event.amount} PV.`;
    case 'stage': {
      const verb = event.delta > 0 ? 'augmente' : 'baisse';
      return `${STAT_SHORT[event.stat]} de ${fighterName(battle, event.side, event.fighter)} ${verb}.`;
    }
    case 'status':
      return `${fighterName(battle, event.side, event.fighter)} ${STATUS_SENTENCES[event.status]}.`;
    case 'status-end':
      return `${fighterName(battle, event.side, event.fighter)} n’est plus affecté (${STATUS_RULES[event.status].label}).`;
    case 'breath':
      return `${fighterName(battle, event.side, event.fighter)} reprend ${event.amount} Souffle.`;
    case 'dodge-up':
      return `${fighterName(battle, event.side, event.fighter)} esquivera mieux pendant ${event.turns} tours.`;
    case 'ko':
      return `${fighterName(battle, event.side, event.fighter)} est K.O. !`;
    case 'capture': {
      const target = fighterName(battle, other, battle.sides[other].active);
      return event.success
        ? `Capture réussie (${percent(event.chance)}) : ${target} est à vous !`
        : `${target} se libère (${percent(event.chance)} de chances).`;
    }
    case 'forfeit':
      return event.side === 'a' ? 'Vous prenez la fuite.' : `${fighterName(battle, 'b', 0)} fuit.`;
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

const WILD_RESULTS = {
  captured: (name: string) => `${name} est capturé !`,
  escaped: (name: string) => `${name} est vaincu, mais s’échappe avant la capture.`,
  lost: (name: string) => `${name} l’emporte et s’enfuit. L’XP de votre sortie est conservée.`,
  fled: (name: string) => `Vous avez pris la fuite : ${name} est parti.`,
  won: (name: string) => `${name} est vaincu.`,
} as const;

const SIEGE_RESULTS = {
  won: () => 'Victoire : les hexagones traversés sont à vous !',
  lost: (name: string) => `${name} tient bon : la zone est protégée pendant 6 h.`,
  fled: () => 'Vous avez abandonné le siège : la zone reste à son défenseur.',
  captured: () => 'Siège terminé.',
  escaped: () => 'Siège terminé.',
} as const;

/** Le défenseur revoit le siège : l'issue est la sienne (camps inversés par l'API). */
const DEFENSE_RESULTS = {
  won: () => 'Défense réussie : la zone est protégée pendant 6 h.',
  lost: (name: string) => `${name} a pris les hexagones traversés.`,
  fled: () => 'L’assaillant a abandonné : la zone reste à vous.',
  captured: () => 'Siège terminé.',
  escaped: () => 'Siège terminé.',
} as const;

const DUEL_RESULTS = {
  won: () => 'Victoire ! Votre classement monte.',
  lost: () => 'Défaite : l’équipe adverse a tenu. Votre classement baisse.',
  fled: () => 'Duel abandonné : il compte comme une défaite.',
  captured: () => 'Duel terminé.',
  escaped: () => 'Duel terminé.',
} as const;

/** Le défenseur revoit le duel : l'issue est la sienne. */
const DUEL_DEFENSE_RESULTS = {
  won: () => 'Votre équipe de défense a tenu.',
  lost: () => 'Votre équipe de défense a été battue.',
  fled: () => 'L’adversaire a abandonné le duel.',
  captured: () => 'Duel terminé.',
  escaped: () => 'Duel terminé.',
} as const;

const ASSAULT_RESULTS = {
  won: () => 'Assaut réussi : la garnison de la zone est entamée.',
  lost: (name: string) => `${name} repousse l’assaut : la garnison tient.`,
  fled: () => 'Assaut abandonné : la garnison tient.',
  captured: () => 'Assaut terminé.',
  escaped: () => 'Assaut terminé.',
} as const;

/** Le défenseur revoit l'assaut : l'issue est la sienne. */
const ASSAULT_DEFENSE_RESULTS = {
  won: () => 'Votre défenseur a repoussé l’assaut.',
  lost: () => 'L’assaut a entamé la garnison de votre zone.',
  fled: () => 'L’assaillant a abandonné.',
  captured: () => 'Assaut terminé.',
  escaped: () => 'Assaut terminé.',
} as const;

function resultMessages(battle: Battle) {
  if (battle.mode === 'assault') {
    return battle.perspective === 'defender' ? ASSAULT_DEFENSE_RESULTS : ASSAULT_RESULTS;
  }
  if (battle.mode === 'duel') {
    return battle.perspective === 'defender' ? DUEL_DEFENSE_RESULTS : DUEL_RESULTS;
  }
  if (battle.perspective === 'defender') return DEFENSE_RESULTS;
  return battle.mode === 'siege' ? SIEGE_RESULTS : WILD_RESULTS;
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
