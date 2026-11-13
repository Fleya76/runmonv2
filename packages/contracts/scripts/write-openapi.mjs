// Écrit `openapi.json` à la racine du paquet. Le fichier est versionné : toute
// modification du contrat apparaît dans la revue, et la CI vérifie qu'il est à jour.
// Script JS hors de `src` : le code du paquet reste sans dépendance à Node
// (il est aussi embarqué dans l'application mobile).
import { writeFileSync } from 'node:fs';
import { buildOpenApiDocument } from '../dist/openapi.js';

const target = new URL('../openapi.json', import.meta.url);
writeFileSync(target, `${JSON.stringify(buildOpenApiDocument(), null, 2)}\n`);
