import type { Metadata } from 'next';
import { ProjectDetail } from '@/features/projects';
import { getProjectTitle } from '@/features/projects/server';

/** Le nom du projet dans l'onglet : plusieurs projets ouverts se distinguent. */
export async function generateMetadata({
  params,
}: PageProps<'/projects/[projectId]'>): Promise<Metadata> {
  const { projectId } = await params;
  return { title: (await getProjectTitle(projectId)) ?? 'Projet' };
}

export default async function ProjectPage({ params }: PageProps<'/projects/[projectId]'>) {
  const { projectId } = await params;
  // `key` : repart d'un état vierge (édition, erreurs) en changeant de projet.
  return <ProjectDetail key={projectId} projectId={projectId} />;
}
