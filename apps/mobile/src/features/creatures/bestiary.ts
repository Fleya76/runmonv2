import {
  type BestiaryStatus,
  bestiaryStatus,
  type ElementType,
  findSpecies,
  SPECIES,
  type SpeciesDefinition,
} from '@runmon/game-core';
import { commonMessages } from '../../shared/i18n/common';
import { pick } from '../../shared/i18n/messages';
import { habitatText, questText } from '../../shared/i18n/species-texts';
import { creatureMessages } from './i18n';

/** Filtres du Bestiaire par état. */
export const BESTIARY_FILTERS = ['all', 'caught', 'missing'] as const;
export type BestiaryFilter = (typeof BESTIARY_FILTERS)[number];

export interface BestiaryProgressDto {
  seen: readonly string[];
  caught: readonly string[];
}

export interface BestiaryEntry {
  species: SpeciesDefinition;
  /** Numéro affiché, « #001 » : rang dans le catalogue. */
  number: string;
  status: BestiaryStatus;
}

export function speciesNumber(speciesId: string): string {
  const index = SPECIES.findIndex((species) => species.id === speciesId);
  return index < 0 ? '#???' : `#${String(index + 1).padStart(3, '0')}`;
}

/** Tout le catalogue embarqué, dans son ordre, avec l'état de chaque espèce pour ce joueur. */
export function bestiaryEntries(
  progress: BestiaryProgressDto,
  filters: { type: ElementType | null; filter: BestiaryFilter },
): BestiaryEntry[] {
  return SPECIES.map((species, index) => ({
    species,
    number: `#${String(index + 1).padStart(3, '0')}`,
    status: bestiaryStatus(progress, species.id),
  })).filter(
    (entry) =>
      (filters.type === null || entry.species.type === filters.type) &&
      (filters.filter === 'all' || (filters.filter === 'caught') === (entry.status === 'caught')),
  );
}

/** Compteurs sur le catalogue de l'application (une espèce inconnue de l'app ne compte pas). */
export function bestiaryCounts(progress: BestiaryProgressDto): {
  seen: number;
  caught: number;
  total: number;
} {
  const known = new Set(SPECIES.map((species) => species.id));
  return {
    seen: progress.seen.filter((id) => known.has(id)).length,
    caught: progress.caught.filter((id) => known.has(id)).length,
    total: SPECIES.length,
  };
}

/**
 * Où trouver l'espèce, visible même inconnue : le Bestiaire sert de guide de sortie.
 * Une forme évoluée renvoie à sa forme précédente, nommée seulement si elle est déjà vue.
 */
export function whereToFind(species: SpeciesDefinition, progress: BestiaryProgressDto): string {
  const t = pick(creatureMessages);
  if (species.quest) {
    return pick(commonMessages).labelled(habitatText(species.habitat), questText(species.quest));
  }
  const previous = SPECIES.find((form) => form.evolvesTo === species.id);
  if (previous) {
    const name = progress.seen.includes(previous.id) ? previous.name : t.where.anotherSpecies;
    return t.where.evolve(name, previous.evolveLevel);
  }
  if (species.starter) return t.where.starter;
  return habitatText(species.habitat);
}

/** Formes de la ligne évolutive, de la base au stade final. */
export function evolutionLine(speciesId: string): SpeciesDefinition[] {
  const species = findSpecies(speciesId);
  return species ? SPECIES.filter((form) => form.lineId === species.lineId) : [];
}
