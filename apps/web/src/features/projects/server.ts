// Point d'entrée réservé au serveur (métadonnées, Server Components) : séparé de
// `index.ts` pour ne jamais embarquer `next/headers` dans un composant client.
export { getProjectTitle } from './server/project-title';
