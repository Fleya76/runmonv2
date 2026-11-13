import { type RunMetrics } from '../activity/run-context.js';
import { type CreatureState, creatureLevel } from '../creature.js';
import { ELEMENT_TYPES, type ElementType } from '../elements.js';
import { RULES } from '../rules.js';
import { getSpecies } from '../species.js';

/** Statuts (specs 4.5). Un seul à la fois par créature. */
export const STATUS_KINDS = ['burn', 'winded', 'cramp', 'soaked'] as const;
export type StatusKind = (typeof STATUS_KINDS)[number];

export const STATUS_RULES: Record<StatusKind, { label: string; turns: number }> = {
  /** −6 % des PV max par tour. */
  burn: { label: 'Brûlure', turns: 3 },
  /** VIT −30 %, pas de récupération de Souffle. */
  winded: { label: 'Essoufflé', turns: 2 },
  /** 25 % de chances de perdre son tour. */
  cramp: { label: 'Crampe', turns: 3 },
  /** Dégâts Électrique subis ×1,2. */
  soaked: { label: 'Trempé', turns: 3 },
};

export const STATUS_EFFECTS = {
  burnShare: 0.06,
  windedSpeedFactor: 0.7,
  crampSkipChance: 0.25,
  soakedElectricFactor: 1.2,
} as const;

export const MOVE_SLOTS = ['base', 'type', 'support', 'signature'] as const;
export type MoveSlot = (typeof MOVE_SLOTS)[number];

export type StageStat = 'atk' | 'def' | 'spd';

/** Effet d'une capacité, appliqué après les dégâts (ou seul pour une capacité de soutien). */
export type MoveEffect =
  | { kind: 'inflict'; status: StatusKind; chance: number }
  | {
      kind: 'stage';
      target: 'self' | 'foe' | 'team';
      stat: StageStat;
      delta: number;
      /** Probabilité de l'effet ; toujours appliqué si absente. */
      chance?: number;
    }
  | { kind: 'heal'; share: number; clearShare?: number }
  | { kind: 'breath'; amount: number }
  | { kind: 'dodge'; bonus: number; turns: number }
  | { kind: 'relay'; share: number }
  | { kind: 'drain'; share: number };

export interface MoveDefinition {
  id: string;
  name: string;
  slot: MoveSlot;
  /** `null` : la capacité prend le type de la créature qui l'utilise (attaque de base). */
  type: ElementType | null;
  /** 0 pour une capacité de soutien (pas de dégâts). */
  power: number;
  breathCost: number;
  priority: number;
  /** Part de la DEF de la cible ignorée. */
  ignoreDefense: number;
  /** Multiplicateur de dégâts à partir du tour indiqué. */
  lateBoost: { fromTurn: number; factor: number } | null;
  critChance: number;
  effects: readonly MoveEffect[];
  description: string;
}

const SLOT_DEFAULTS: Record<MoveSlot, { power: number; breathCost: number }> = {
  base: { power: 40, breathCost: 0 },
  type: { power: 75, breathCost: 2 },
  support: { power: 0, breathCost: 2 },
  signature: { power: 110, breathCost: 4 },
};

type MoveSpec = Pick<MoveDefinition, 'id' | 'name' | 'description'> &
  Partial<Omit<MoveDefinition, 'id' | 'name' | 'description' | 'slot' | 'type'>>;

interface TypeMoves {
  type: MoveSpec;
  support: MoveSpec;
  signature: MoveSpec;
}

/**
 * Capacités par type. Capacités de type et de soutien : specs 4.5. Les
 * capacités signature ne sont pas détaillées dans les specs (« soin, bouclier,
 * brûlure, ralentissement… ») : celles-ci sont un premier jeu, une par type,
 * à rééquilibrer d'après les simulations. Éboulis et Charge n'ont pas d'effet
 * secondaire : leur puissance est relevée à 85 pour compenser.
 */
const TYPE_MOVES: Record<ElementType, TypeMoves> = {
  water: {
    type: {
      id: 'averse',
      name: 'Averse',
      description: 'Peut rendre la cible Trempée (20 %).',
      power: 80,
      effects: [{ kind: 'inflict', status: 'soaked', chance: 0.2 }],
    },
    support: {
      id: 'hydratation',
      name: 'Hydratation',
      description: 'Rend 25 % des PV.',
      effects: [{ kind: 'heal', share: 0.25 }],
    },
    signature: {
      id: 'deferlante',
      name: 'Déferlante',
      description: 'Peut rendre la cible Trempée (30 %) et baisser son ATQ d’un cran (40 %).',
      effects: [
        { kind: 'inflict', status: 'soaked', chance: 0.3 },
        { kind: 'stage', target: 'foe', stat: 'atk', delta: -1, chance: 0.4 },
      ],
    },
  },
  fire: {
    type: {
      id: 'braise',
      name: 'Braise',
      description: 'Peut brûler la cible (15 %).',
      effects: [{ kind: 'inflict', status: 'burn', chance: 0.15 }],
    },
    support: {
      id: 'echauffement',
      name: 'Échauffement',
      description: 'ATQ +1 cran.',
      effects: [{ kind: 'stage', target: 'self', stat: 'atk', delta: 1 }],
    },
    signature: {
      id: 'fournaise',
      name: 'Fournaise',
      description: 'Peut brûler la cible (50 %).',
      effects: [{ kind: 'inflict', status: 'burn', chance: 0.5 }],
    },
  },
  plant: {
    type: {
      id: 'ronces',
      name: 'Ronces',
      description: 'Peut baisser la VIT de la cible d’un cran (30 %).',
      effects: [{ kind: 'stage', target: 'foe', stat: 'spd', delta: -1, chance: 0.3 }],
    },
    support: {
      id: 'photosynthese',
      name: 'Photosynthèse',
      description: 'Rend 20 % des PV, 35 % par temps clair.',
      effects: [{ kind: 'heal', share: 0.2, clearShare: 0.35 }],
    },
    signature: {
      id: 'seve-vive',
      name: 'Sève vive',
      description: 'Récupère 30 % des dégâts infligés.',
      effects: [{ kind: 'drain', share: 0.3 }],
    },
  },
  electric: {
    type: {
      id: 'etincelle',
      name: 'Étincelle',
      description: 'Peut donner une Crampe à la cible (15 %).',
      effects: [{ kind: 'inflict', status: 'cramp', chance: 0.15 }],
    },
    support: {
      id: 'survolte',
      name: 'Survolté',
      description: 'VIT +2 crans.',
      effects: [{ kind: 'stage', target: 'self', stat: 'spd', delta: 2 }],
    },
    signature: {
      id: 'foudre',
      name: 'Foudre',
      description: 'Peut donner une Crampe à la cible (30 %).',
      effects: [{ kind: 'inflict', status: 'cramp', chance: 0.3 }],
    },
  },
  earth: {
    type: { id: 'eboulis', name: 'Éboulis', description: 'Attaque puissante.', power: 90 },
    support: {
      id: 'ancrage',
      name: 'Ancrage',
      description: 'DEF +2 crans.',
      effects: [{ kind: 'stage', target: 'self', stat: 'def', delta: 2 }],
    },
    signature: {
      id: 'seisme',
      name: 'Séisme',
      description: 'DEF de la cible −1 cran.',
      effects: [{ kind: 'stage', target: 'foe', stat: 'def', delta: -1 }],
    },
  },
  wind: {
    type: { id: 'rafale', name: 'Rafale', description: 'Frappe en premier.', priority: 1 },
    support: {
      id: 'vent-arriere',
      name: 'Vent arrière',
      description: 'VIT +1 cran pour toute l’équipe.',
      effects: [{ kind: 'stage', target: 'team', stat: 'spd', delta: 1 }],
    },
    signature: { id: 'tornade', name: 'Tornade', description: 'Frappe en premier.', priority: 1 },
  },
  dark: {
    type: {
      id: 'ombre',
      name: 'Ombre',
      description: 'Ignore 30 % de la DEF de la cible.',
      ignoreDefense: 0.3,
    },
    support: {
      id: 'nuit-noire',
      name: 'Nuit noire',
      description: 'Esquive +15 % pendant 3 tours.',
      effects: [{ kind: 'dodge', bonus: 0.15, turns: 3 }],
    },
    signature: {
      id: 'eclipse',
      name: 'Éclipse',
      description: 'Ignore 10 % de la DEF de la cible.',
      ignoreDefense: 0.1,
    },
  },
  endurance: {
    type: {
      id: 'longue-foulee',
      name: 'Longue foulée',
      description: '+50 % de dégâts après le 5e tour.',
      lateBoost: { fromTurn: 6, factor: 1.5 },
    },
    support: {
      id: 'second-souffle',
      name: 'Second souffle',
      description: 'Rend 30 % des PV.',
      effects: [{ kind: 'heal', share: 0.3 }],
    },
    signature: {
      id: 'train-d-enfer',
      name: 'Train d’enfer',
      description: 'Peut Essouffler la cible (30 %).',
      effects: [{ kind: 'inflict', status: 'winded', chance: 0.3 }],
    },
  },
  social: {
    type: {
      id: 'relais',
      name: 'Relais',
      description: 'Soigne de 10 % la créature suivante de l’équipe.',
      effects: [{ kind: 'relay', share: 0.1 }],
    },
    support: {
      id: 'encouragement',
      name: 'Encouragement',
      description: 'ATQ +1 cran pour toute l’équipe.',
      effects: [{ kind: 'stage', target: 'team', stat: 'atk', delta: 1 }],
    },
    signature: {
      id: 'echappee',
      name: 'Échappée',
      description: 'Peut donner VIT +1 cran à toute l’équipe (50 %).',
      effects: [{ kind: 'stage', target: 'team', stat: 'spd', delta: 1, chance: 0.5 }],
    },
  },
  normal: {
    type: { id: 'charge', name: 'Charge', description: 'Attaque puissante.', power: 80 },
    support: {
      id: 'recuperation',
      name: 'Récupération',
      description: '+2 Souffle.',
      effects: [{ kind: 'breath', amount: 2 }],
    },
    signature: {
      id: 'sprint-final',
      name: 'Sprint final',
      description: 'Coup critique fréquent (25 %).',
      critChance: 0.25,
    },
  },
};

function defineMove(slot: MoveSlot, type: ElementType | null, spec: MoveSpec): MoveDefinition {
  return {
    slot,
    type,
    power: SLOT_DEFAULTS[slot].power,
    breathCost: SLOT_DEFAULTS[slot].breathCost,
    priority: 0,
    ignoreDefense: 0,
    lateBoost: null,
    critChance: RULES.battle.critChance,
    effects: [],
    ...spec,
  };
}

/** Attaque de base : prend le type de son utilisateur, pour que les types comptent dès le niveau 1. */
export const BASE_MOVE_ID = 'elan';

function buildMoves(): Map<string, MoveDefinition> {
  const moves = new Map<string, MoveDefinition>();
  moves.set(
    BASE_MOVE_ID,
    defineMove('base', null, {
      id: BASE_MOVE_ID,
      name: 'Élan',
      description: 'Attaque de base, du type de la créature. Gratuite.',
    }),
  );
  for (const type of ELEMENT_TYPES) {
    const entry = TYPE_MOVES[type];
    for (const slot of ['type', 'support', 'signature'] as const) {
      const move = defineMove(slot, type, entry[slot]);
      if (moves.has(move.id)) throw new Error(`Capacité en double : ${move.id}`);
      moves.set(move.id, move);
    }
  }
  return moves;
}

const MOVES = buildMoves();

export const MOVE_IDS: readonly string[] = [...MOVES.keys()];

export function findMove(id: string): MoveDefinition | undefined {
  return MOVES.get(id);
}

export function getMove(id: string): MoveDefinition {
  const move = MOVES.get(id);
  if (!move) throw new Error(`Capacité inconnue : ${id}`);
  return move;
}

export function typeMovesOf(type: ElementType): Record<Exclude<MoveSlot, 'base'>, MoveDefinition> {
  const entry = TYPE_MOVES[type];
  return {
    type: getMove(entry.type.id),
    support: getMove(entry.support.id),
    signature: getMove(entry.signature.id),
  };
}

/**
 * Condition de course pour apprendre la capacité de soutien (specs 4.5),
 * comptée depuis la capture. Eau : les specs demandent « 3 sorties sous la
 * pluie », or seule la distance sous la pluie est suivie ; 5 km en tient lieu.
 */
export const SUPPORT_CONDITIONS: Record<
  ElementType,
  { metric: keyof RunMetrics; min: number; description: string }
> = {
  water: { metric: 'rainDistanceM', min: 5_000, description: '5 km sous la pluie' },
  fire: { metric: 'heatDistanceM', min: 1, description: '1 sortie par forte chaleur' },
  plant: { metric: 'trailDistanceM', min: 20_000, description: '20 km en trail ou en forêt' },
  electric: { metric: 'stormRuns', min: 1, description: '1 sortie sous l’orage' },
  earth: { metric: 'elevationGainM', min: 500, description: '500 m de D+ cumulés' },
  wind: { metric: 'windyRuns', min: 3, description: '3 sorties par vent fort' },
  dark: { metric: 'nightRuns', min: 5, description: '5 sorties de nuit' },
  endurance: { metric: 'longRuns', min: 1, description: '1 sortie de plus de 15 km' },
  social: { metric: 'groupRuns', min: 1, description: '1 sortie de groupe' },
  normal: { metric: 'runs', min: 10, description: '10 sorties au total' },
};

/**
 * Capacités connues d'une créature, dans l'ordre des emplacements : base dès
 * la capture, type au niveau 10, soutien selon ses sorties, signature une fois
 * évoluée (stade 2 ou plus). Un légendaire, qui n'évolue pas, l'a d'emblée.
 */
export function learnedMoves(creature: CreatureState): string[] {
  const species = getSpecies(creature.speciesId);
  const moves = typeMovesOf(species.type);
  const learned = [BASE_MOVE_ID];
  if (creatureLevel(creature) >= RULES.battle.typeMoveLevel) learned.push(moves.type.id);
  const condition = SUPPORT_CONDITIONS[species.type];
  if (creature.metrics[condition.metric] >= condition.min) learned.push(moves.support.id);
  if (species.stage > 1 || species.rarity === 'legendary') learned.push(moves.signature.id);
  return learned;
}
