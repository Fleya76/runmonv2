import { ApiError, unwrap } from '@runmon/api-client';
import type { User } from '@runmon/contracts';
import { cache } from 'react';
import { serverApi } from '@/shared/lib/api-server';

/**
 * Utilisateur de la requête en cours, vérifié par l'API (pas seulement par la
 * présence du cookie). Mémorisé le temps d'un rendu pour éviter les appels redondants.
 * `null` si la session est absente ou expirée ; toute autre erreur remonte.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  try {
    const { user } = await unwrap((await serverApi()).GET('/api/v1/auth/me'));
    return user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
});
