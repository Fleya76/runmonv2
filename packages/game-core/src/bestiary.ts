import { findSpecies, SPECIES } from './species.js';

/** État d'une espèce dans le Bestiaire d'un joueur (ADR 0030). */
export type BestiaryStatus = 'unknown' | 'seen' | 'caught';

export interface BestiaryProgress {
  /** Espèces rencontrées ou capturées, dans l'ordre du catalogue (contient `caught`). */
  seen: string[];
  /** Espèces possédées un jour, dans l'ordre du catalogue. */
  caught: string[];
}

/**
 * Bestiaire calculé à partir de l'état du joueur, sans historique dédié :
 * - une créature possédée prouve aussi ses formes précédentes, car l'évolution
 *   change l'espèce sur place et les rencontres ne donnent que des formes de base ;
 * - une espèce rencontrée (quelle que soit l'issue) est vue.
 * Les identifiants inconnus du catalogue (règles plus récentes) sont ignorés.
 */
export function bestiaryProgress(
  ownedSpeciesIds: Iterable<string>,
  encounteredSpeciesIds: Iterable<string>,
): BestiaryProgress {
  const caught = new Set<string>();
  for (const id of ownedSpeciesIds) {
    const species = findSpecies(id);
    if (!species) continue;
    for (const form of SPECIES) {
      if (form.lineId === species.lineId && form.stage <= species.stage) caught.add(form.id);
    }
  }
  const seen = new Set(caught);
  for (const id of encounteredSpeciesIds) {
    if (findSpecies(id)) seen.add(id);
  }
  return {
    seen: SPECIES.filter((s) => seen.has(s.id)).map((s) => s.id),
    caught: SPECIES.filter((s) => caught.has(s.id)).map((s) => s.id),
  };
}

export function bestiaryStatus(
  progress: { seen: readonly string[]; caught: readonly string[] },
  speciesId: string,
): BestiaryStatus {
  if (progress.caught.includes(speciesId)) return 'caught';
  return progress.seen.includes(speciesId) ? 'seen' : 'unknown';
}
