import { projectStatusSchema } from '@runmon/contracts';
import type { Metadata } from 'next';
import { ProjectList } from '@/features/projects';

export const metadata: Metadata = { title: 'Projets' };

export default async function ProjectsPage({ searchParams }: PageProps<'/projects'>) {
  // Valeur d'URL non fiable : un statut inconnu revient à « tous ».
  const status = projectStatusSchema.safeParse((await searchParams).status).data;
  return <ProjectList status={status} />;
}
