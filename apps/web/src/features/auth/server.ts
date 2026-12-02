// Point d'entrée réservé au serveur (Server Components, layouts) : séparé de
// `index.ts` pour ne jamais embarquer `next/headers` dans un composant client.
export { getCurrentUser } from './server/current-user';
export { redirectIfSignedIn } from './server/redirect-signed-in';
