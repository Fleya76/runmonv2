import { ApiError } from '@runmon/api-client';
import { ProjectErrorCode } from '@runmon/contracts';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useColors } from '@/shared/lib/theme';
import { useDeleteProject, useProject, useUpdateProject } from '../projects-queries';
import { ProjectForm, projectErrorMessages } from './project-form';

function messageFor(error: unknown): string {
  if (error instanceof ApiError) {
    return (
      projectErrorMessages[error.code as keyof typeof projectErrorMessages] ??
      describeApiError(error)
    );
  }
  return describeApiError(error);
}

export function ProjectDetail({ projectId }: { projectId: string }) {
  const router = useRouter();
  const colors = useColors();
  const { data: project, error, isPending, isError, refetch } = useProject(projectId);
  const update = useUpdateProject(projectId);
  const remove = useDeleteProject(projectId);
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (isPending)
    return <ActivityIndicator accessibilityLabel="Chargement" color={colors.primary} />;

  if (isError) {
    const notFound = error instanceof ApiError && error.code === ProjectErrorCode.NotFound;
    return (
      <>
        <Banner
          tone="error"
          message={
            notFound ? 'Ce projet n’existe pas ou vous n’y avez pas accès.' : messageFor(error)
          }
        />
        {!notFound && (
          <Button variant="outline" onPress={() => void refetch()}>
            <Text>Réessayer</Text>
          </Button>
        )}
      </>
    );
  }

  const archived = project.status === 'archived';

  async function run(action: () => Promise<unknown>) {
    setActionError(null);
    try {
      await action();
    } catch (cause) {
      setActionError(messageFor(cause));
    }
  }

  function confirmDelete() {
    Alert.alert('Supprimer le projet', `Supprimer définitivement « ${project?.name} » ?`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () =>
          void run(async () => {
            await remove.mutateAsync();
            router.back();
          }),
      },
    ]);
  }

  return (
    <>
      <Stack.Screen options={{ title: project.name }} />
      {actionError && <Banner tone="error" message={actionError} />}
      {editing ? (
        <>
          <ProjectForm
            defaultValues={{ name: project.name, description: project.description }}
            submitLabel="Enregistrer"
            onSubmit={async (values) => {
              await update.mutateAsync(values);
              setEditing(false);
            }}
          />
          <Button variant="outline" onPress={() => setEditing(false)}>
            <Text>Annuler</Text>
          </Button>
        </>
      ) : (
        <>
          <Text variant="h1">{project.name}</Text>
          {archived && <Text className="text-muted-foreground">Archivé</Text>}
          <Text className="text-muted-foreground">
            {project.description || 'Aucune description.'}
          </Text>
          {!archived && (
            <Button onPress={() => setEditing(true)}>
              <Text>Modifier</Text>
            </Button>
          )}
          <Button
            variant="outline"
            pending={update.isPending}
            onPress={() =>
              void run(() => update.mutateAsync({ status: archived ? 'active' : 'archived' }))
            }
          >
            <Text>{archived ? 'Désarchiver' : 'Archiver'}</Text>
          </Button>
          <Button variant="destructive" pending={remove.isPending} onPress={confirmDelete}>
            <Text>Supprimer</Text>
          </Button>
        </>
      )}
    </>
  );
}
