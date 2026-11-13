'use client';

import { useRouter } from 'next/navigation';
import { useCreateProject } from '../api/projects-queries';
import { ProjectForm } from './project-form';

export function NewProject() {
  const router = useRouter();
  const create = useCreateProject();

  return (
    <div className="flex flex-col gap-6">
      <h1>Nouveau projet</h1>
      <ProjectForm
        submitLabel="Créer le projet"
        onSubmit={async (values) => {
          const project = await create.mutateAsync(values);
          router.push(`/projects/${project.id}`);
        }}
        onCancel={() => router.push('/projects')}
      />
    </div>
  );
}
