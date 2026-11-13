/** Garantit à la compilation qu'un `switch` traite tous les cas d'une union. */
export function assertNever(value: never): never {
  throw new Error(`Cas non géré : ${JSON.stringify(value)}`);
}
