import { SESSION_COOKIE_NAME } from '@runmon/contracts';
import type { Route } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getCurrentUser } from './current-user';

/**
 * Connexion et inscription n'ont pas de sens avec une session valide : on rouvre
 * la page voulue. La session est vérifiée par l'API, pas par le seul cookie : un
 * cookie expiré laisse le formulaire affiché (pas de boucle avec l'espace connecté).
 * API injoignable : le formulaire reste affiché, il dira lui-même l'erreur.
 */
export async function redirectIfSignedIn(to: Route): Promise<void> {
  if (!(await cookies()).has(SESSION_COOKIE_NAME)) return;
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect(to);
}
