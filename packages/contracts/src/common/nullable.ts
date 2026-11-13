import { z, type ZodType } from 'zod';

/**
 * Référence nullable à un schéma nommé (`.meta({ id })`). `schema.nullable()`
 * ferait parfois de `null` une valeur du composant OpenAPI lui-même (selon
 * l'ordre de rencontre des schémas), et donc de toutes ses utilisations : une
 * union produit `anyOf: [$ref, null]` sans toucher au composant.
 */
export function nullable<T extends ZodType>(schema: T) {
  return z.union([schema, z.null()]);
}
