import {
  ELEMENT_LABELS,
  type ElementType,
  findSpecies,
  RARITY_LABELS,
  type SpeciesDefinition,
} from '@runmon/game-core';

/**
 * Le catalogue est embarqué (`@runmon/game-core`, même version de règles que
 * le serveur) : l'affichage n'attend pas le réseau. Une espèce inconnue
 * (application plus ancienne que le serveur) s'affiche par son identifiant.
 */
export function speciesInfo(speciesId: string): {
  name: string;
  typeLabel: string;
  rarityLabel: string;
  species: SpeciesDefinition | undefined;
} {
  const species = findSpecies(speciesId);
  return {
    name: species?.name ?? speciesId,
    typeLabel: species ? ELEMENT_LABELS[species.type] : '',
    rarityLabel: species ? RARITY_LABELS[species.rarity] : '',
    species,
  };
}

export function typeLabel(type: ElementType): string {
  return ELEMENT_LABELS[type];
}
