import { ProjectDetail } from '@/features/projects';

export default async function ProjectPage({ params }: PageProps<'/projects/[projectId]'>) {
  const { projectId } = await params;
  // `key` : repart d'un état vierge (édition, erreurs) en changeant de projet.
  return <ProjectDetail key={projectId} projectId={projectId} />;
}
