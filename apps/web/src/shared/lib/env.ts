import { z } from 'zod';

// `process.env.NEXT_PUBLIC_*` doit être écrit en toutes lettres pour que Next
// l'intègre au bundle client : pas d'accès dynamique ici.
const publicEnv = z
  .object({ NEXT_PUBLIC_API_URL: z.url() })
  .parse({ NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL });

/** URL de l'API appelée depuis le navigateur. */
export const publicApiUrl = publicEnv.NEXT_PUBLIC_API_URL;

// Liens des fiches App Store et Google Play : absents tant que l'app n'est pas publiée.
const storeEnv = z
  .object({
    NEXT_PUBLIC_APP_STORE_URL: z.url().optional(),
    NEXT_PUBLIC_PLAY_STORE_URL: z.url().optional(),
  })
  .parse({
    NEXT_PUBLIC_APP_STORE_URL: process.env.NEXT_PUBLIC_APP_STORE_URL || undefined,
    NEXT_PUBLIC_PLAY_STORE_URL: process.env.NEXT_PUBLIC_PLAY_STORE_URL || undefined,
  });

export const storeUrls = {
  appStore: storeEnv.NEXT_PUBLIC_APP_STORE_URL,
  playStore: storeEnv.NEXT_PUBLIC_PLAY_STORE_URL,
};

/** URL de l'API appelée depuis le serveur Next (réseau interne si fourni). */
export function serverApiUrl(): string {
  return z.url().optional().parse(process.env.API_INTERNAL_URL) ?? publicApiUrl;
}
