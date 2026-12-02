import { unwrap } from '@runmon/api-client';
import { serverApi } from '@/shared/lib/api-server';

/**
 * Nom du projet pour le titre de l'onglet. Le projet d'un autre compte, absent
 * ou une API injoignable donnent `null` : le titre générique suffit, la page
 * affiche elle-même l'erreur.
 */
export async function getProjectTitle(projectId: string): Promise<string | null> {
  try {
    const project = await unwrap(
      (await serverApi()).GET('/api/v1/projects/{projectId}', { params: { path: { projectId } } }),
    );
    return project.name;
  } catch {
    return null;
  }
}
