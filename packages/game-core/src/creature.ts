import { addRunToMetrics, type RunContext, type RunMetrics } from './activity/run-context.js';
import { evolutionEssenceCost } from './essences.js';
import { RULES } from './rules.js';
import { getSpecies, type SpeciesDefinition } from './species.js';
import { addTrainingPoints, computeStats, type Stats, ZERO_STATS } from './stats.js';
import { trainingPointsFor } from './training.js';
import { addXp, levelForXp } from './xp.js';

/** État persistant d'une créature, tel que le serveur le stocke. */
export interface CreatureState {
  speciesId: string;
  /** XP totale depuis le niveau 1 (1 XP = 1 mètre). */
  xp: number;
  trainingPoints: Stats;
  metrics: RunMetrics;
}

export function creatureLevel(creature: Pick<CreatureState, 'xp'>): number {
  return levelForXp(creature.xp);
}

export function creatureStats(creature: CreatureState): Stats {
  return computeStats(
    getSpecies(creature.speciesId).baseStats,
    creatureLevel(creature),
    creature.trainingPoints,
  );
}

export interface CreatureGain {
  xp: number;
  levelBefore: number;
  levelAfter: number;
  trainingPoints: Stats;
}

/**
 * Applique une sortie à l'équipe (specs 3.5) : la créature active reçoit toute
 * l'XP créditée, les PE et les compteurs de course ; 25 % de l'XP est en plus
 * partagé entre les autres membres, pour ne pas pénaliser la diversité.
 */
export function applyRunToTeam<T extends CreatureState>(input: {
  active: T;
  others: readonly T[];
  creditedXp: number;
  context: RunContext;
  runsLast7Days: number;
}): { active: T; activeGain: CreatureGain; others: { creature: T; gain: CreatureGain }[] } {
  const { active, others, creditedXp, context } = input;

  const levelBefore = creatureLevel(active);
  const xp = addXp(active.xp, creditedXp);
  const levelAfter = levelForXp(xp);
  // Les PE de la sortie sont plafonnés au niveau atteint après la sortie.
  const earned = creditedXp > 0 ? trainingPointsFor(context, input.runsLast7Days) : ZERO_STATS;
  const trainingPoints = addTrainingPoints(active.trainingPoints, earned, levelAfter);
  const gainedPoints: Stats = {
    hp: trainingPoints.hp - active.trainingPoints.hp,
    atk: trainingPoints.atk - active.trainingPoints.atk,
    spd: trainingPoints.spd - active.trainingPoints.spd,
    def: trainingPoints.def - active.trainingPoints.def,
  };

  const share =
    others.length > 0 ? Math.floor((creditedXp * RULES.teamShareFactor) / others.length) : 0;

  return {
    active: {
      ...active,
      xp,
      trainingPoints,
      metrics: creditedXp > 0 ? addRunToMetrics(active.metrics, context) : active.metrics,
    },
    activeGain: { xp: xp - active.xp, levelBefore, levelAfter, trainingPoints: gainedPoints },
    others: others.map((creature) => {
      const before = creatureLevel(creature);
      const nextXp = addXp(creature.xp, share);
      return {
        creature: { ...creature, xp: nextXp },
        gain: {
          xp: nextXp - creature.xp,
          levelBefore: before,
          levelAfter: levelForXp(nextXp),
          trainingPoints: { ...ZERO_STATS },
        },
      };
    }),
  };
}

export type EvolutionCheck =
  | {
      ok: true;
      to: SpeciesDefinition;
      /** Essences à dépenser : 0 quand la condition de course est remplie. */
      essenceCost: number;
    }
  | {
      ok: false;
      reason: 'FINAL_STAGE' | 'LEVEL_TOO_LOW' | 'CONDITION_NOT_MET' | 'NOT_ENOUGH_ESSENCES';
    };

/**
 * Évolution possible si le niveau est atteint ET la condition de course du type
 * remplie (specs 3.4), ou, à défaut, si le joueur paie en Essences du type
 * (`payment`, ADR 0013). La condition remplie ne coûte jamais rien.
 */
export function checkEvolution(
  creature: CreatureState,
  payment?: { essences: number },
): EvolutionCheck {
  const species = getSpecies(creature.speciesId);
  const cost = evolutionEssenceCost(creature.speciesId);
  if (!species.evolvesTo || species.evolveLevel === null || !species.evolveCondition || !cost) {
    return { ok: false, reason: 'FINAL_STAGE' };
  }
  if (creatureLevel(creature) < species.evolveLevel) return { ok: false, reason: 'LEVEL_TOO_LOW' };
  const to = getSpecies(species.evolvesTo);
  const condition = species.evolveCondition;
  if (creature.metrics[condition.metric] >= condition.min) return { ok: true, to, essenceCost: 0 };
  if (!payment) return { ok: false, reason: 'CONDITION_NOT_MET' };
  if (payment.essences < cost.amount) return { ok: false, reason: 'NOT_ENOUGH_ESSENCES' };
  return { ok: true, to, essenceCost: cost.amount };
}

/** Progression vers la condition d'évolution, entre 0 et 1 (pour l'affichage). */
export function evolutionProgress(creature: CreatureState): number | null {
  const condition = getSpecies(creature.speciesId).evolveCondition;
  if (!condition) return null;
  return Math.min(1, creature.metrics[condition.metric] / condition.min);
}
