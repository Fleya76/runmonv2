import { pushDataSchema } from '@runmon/contracts';
import type { Href } from 'expo-router';

/** Écrans qu'une notification peut ouvrir : rien d'autre, même si le serveur le demandait. */
const ALLOWED = [
  /^\/battle\/[0-9a-f-]{36}$/,
  /^\/activity\/[0-9a-f-]{36}$/,
  /^\/zones$/,
  /^\/league$/,
  /^\/crew$/,
  /^\/map$/,
];

/**
 * Écran à ouvrir quand le joueur touche une notification, ou `null`. Les
 * données viennent du réseau : elles sont validées avant de naviguer.
 */
export function pushTarget(data: unknown): Extract<Href, string> | null {
  const parsed = pushDataSchema.safeParse(data);
  if (!parsed.success || !parsed.data.url) return null;
  const url = parsed.data.url;
  return isAllowed(url) ? url : null;
}

/**
 * Garde de type plutôt qu'un `as Href` : les routes typées d'Expo n'existent
 * qu'en local (`.expo/types`, ignoré par git), où le cast est requis, alors
 * qu'en CI `Href` vaut `string` et le lint le déclare inutile.
 */
function isAllowed(url: string): url is Extract<Href, string> {
  return ALLOWED.some((pattern) => pattern.test(url));
}
