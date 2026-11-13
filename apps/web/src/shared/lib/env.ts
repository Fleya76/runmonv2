import { z } from 'zod';

// `process.env.NEXT_PUBLIC_*` doit être écrit en toutes lettres pour que Next
// l'intègre au bundle client : pas d'accès dynamique ici.
const publicEnv = z
  .object({ NEXT_PUBLIC_API_URL: z.url() })
  .parse({ NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL });

/** URL de l'API appelée depuis le navigateur. */
export const publicApiUrl = publicEnv.NEXT_PUBLIC_API_URL;

/** URL de l'API appelée depuis le serveur Next (réseau interne si fourni). */
export function serverApiUrl(): string {
  return z.url().optional().parse(process.env.API_INTERNAL_URL) ?? publicApiUrl;
}
