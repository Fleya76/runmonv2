// Frontières entre features : une feature n'est consommée qu'à travers ses
// points d'entrée publics (`<nom>/index.ts`, et `<nom>/server.ts` pour le code
// réservé au serveur), jamais par ses fichiers internes.
/**
 * @param {string} featuresDir nom du dossier qui regroupe les features (`features` ou `modules`)
 * @returns {import('eslint').Linter.Config}
 */
export function featureBoundaries(featuresDir) {
  return {
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                `@/${featuresDir}/*/*`,
                `**/${featuresDir}/*/*`,
                `!**/${featuresDir}/*/index`,
                `!**/${featuresDir}/*/index.js`,
                `!**/${featuresDir}/*/server`,
              ],
              message: `Importer une autre feature via son index public (${featuresDir}/<nom>).`,
            },
          ],
        },
      ],
    },
  };
}
