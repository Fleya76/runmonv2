import type { Creature, Species } from '@runmon/contracts';
import {
  checkEvolution,
  creatureStats,
  evolutionEssenceCost,
  evolutionProgress,
  getSpecies,
  levelProgress,
  roleOf,
  type SpeciesDefinition,
  specialtyOf,
} from '@runmon/game-core';
import { type CreatureRecord, toCreatureState } from '../infrastructure/creatures.repository.js';

/** Contrat public : le propriétaire n'est pas exposé (c'est toujours l'appelant). */
export function toCreatureDto(record: CreatureRecord): Creature {
  const state = toCreatureState(record);
  const progress = levelProgress(state.xp);
  const species = getSpecies(state.speciesId);
  const evolution = checkEvolution(state);
  return {
    id: record.id,
    speciesId: state.speciesId,
    level: progress.level,
    xp: state.xp,
    xpIntoLevel: progress.xpIntoLevel,
    xpForNextLevel: progress.xpForNextLevel,
    trainingPoints: state.trainingPoints,
    stats: creatureStats(state),
    location: record.location,
    isActive: record.isActive,
    role: roleOf(state.speciesId),
    specialty: specialtyOf(state),
    metrics: state.metrics,
    evolution: {
      canEvolve: evolution.ok,
      toSpeciesId: species.evolvesTo,
      level: species.evolveLevel,
      condition: species.evolveCondition,
      progress: evolutionProgress(state),
      essenceCost: evolutionEssenceCost(state.speciesId),
    },
    capturedAt: record.createdAt.toISOString(),
  };
}

/** Le catalogue public ne révèle pas les conditions d'apparition exactes (`spawn`). */
export function toSpeciesDto(species: SpeciesDefinition): Species {
  return {
    id: species.id,
    name: species.name,
    type: species.type,
    rarity: species.rarity,
    stage: species.stage,
    lineId: species.lineId,
    strongStat: species.strongStat,
    baseStats: species.baseStats,
    animal: species.animal,
    habitat: species.habitat,
    starter: species.starter,
    evolvesTo: species.evolvesTo,
    evolveLevel: species.evolveLevel,
    evolveCondition: species.evolveCondition,
    quest: species.quest,
  };
}
