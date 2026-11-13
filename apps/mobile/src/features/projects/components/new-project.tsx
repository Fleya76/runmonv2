import { useRouter } from 'expo-router';
import { useCreateProject } from '../projects-queries';
import { ProjectForm } from './project-form';

export function NewProject() {
  const router = useRouter();
  const create = useCreateProject();

  return (
    <ProjectForm
      submitLabel="Créer le projet"
      onSubmit={async (values) => {
        const project = await create.mutateAsync(values);
        router.replace({ pathname: '/projects/[projectId]', params: { projectId: project.id } });
      }}
    />
  );
}
