import { type ApiClient, createApiClient } from '@runmon/api-client';
import { SESSION_COOKIE_NAME } from '@runmon/contracts';
import { cookies } from 'next/headers';
import { serverApiUrl } from './env';

/**
 * Client pour les Server Components et Server Actions : relaie la session de
 * l'utilisateur courant sous forme de jeton Bearer. Créé à chaque requête,
 * jamais partagé entre utilisateurs.
 */
export async function serverApi(): Promise<ApiClient> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  return createApiClient({
    baseUrl: serverApiUrl(),
    getAccessToken: () => token,
    // Données personnelles : jamais dans le cache de données de Next.
    fetch: (input) => fetch(input, { cache: 'no-store' }),
  });
}
