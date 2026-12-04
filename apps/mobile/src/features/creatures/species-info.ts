import { type ElementType, findSpecies, type SpeciesDefinition } from '@runmon/game-core';
import { gameVocabulary } from '../../shared/i18n/game';

/**
 * Le catalogue est embarqué (`@runmon/game-core`, même version de règles que
 * le serveur) : l'affichage n'attend pas le réseau. Une espèce inconnue
 * (application plus ancienne que le serveur) s'affiche par son identifiant.
 * Les noms d'espèces sont des noms propres : ils ne se traduisent pas.
 */
export function speciesInfo(speciesId: string): {
  name: string;
  typeLabel: string;
  rarityLabel: string;
  species: SpeciesDefinition | undefined;
} {
  const species = findSpecies(speciesId);
  const vocabulary = gameVocabulary();
  return {
    name: species?.name ?? speciesId,
    typeLabel: species ? vocabulary.elements[species.type] : '',
    rarityLabel: species ? vocabulary.rarities[species.rarity] : '',
    species,
  };
}

export function typeLabel(type: ElementType): string {
  return gameVocabulary().elements[type];
}
