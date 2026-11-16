import { pushDataSchema } from '@runmon/contracts';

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
export function pushTarget(data: unknown): string | null {
  const parsed = pushDataSchema.safeParse(data);
  if (!parsed.success || !parsed.data.url) return null;
  const url = parsed.data.url;
  return ALLOWED.some((pattern) => pattern.test(url)) ? url : null;
}
