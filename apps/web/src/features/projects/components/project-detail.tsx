'use client';

import { ApiError } from '@runmon/api-client';
import { ProjectErrorCode } from '@runmon/contracts';
import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert, AlertAction, AlertDescription } from '@/shared/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shared/components/ui/alert-dialog';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { describeApiError } from '@/shared/lib/form-errors';
import { useDeleteProject, useProject, useUpdateProject } from '../api/projects-queries';
import { ProjectForm, projectErrorMessages } from './project-form';

export function ProjectDetail({ projectId }: { projectId: string }) {
  const router = useRouter();
  const { data: project, error, isPending, isError, refetch } = useProject(projectId);
  const update = useUpdateProject(projectId);
  const remove = useDeleteProject(projectId);
  const [editing, setEditing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  // Confirmation de la dernière action réussie, annoncée aux lecteurs d'écran.
  const [notice, setNotice] = useState<string | null>(null);

  if (isPending) {
    return (
      <p role="status" aria-live="polite" className="text-muted-foreground flex items-center gap-2">
        <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        Chargement du projet…
      </p>
    );
  }

  if (isError) {
    const notFound = error instanceof ApiError && error.code === ProjectErrorCode.NotFound;
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {notFound
            ? 'Ce projet n’existe pas ou vous n’y avez pas accès.'
            : error instanceof ApiError
              ? describeApiError(error)
              : 'Erreur inattendue.'}{' '}
          {notFound && <Link href="/projects">Retour aux projets</Link>}
        </AlertDescription>
        {!notFound && (
          <AlertAction>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Réessayer
            </Button>
          </AlertAction>
        )}
      </Alert>
    );
  }

  const archived = project.status === 'archived';

  async function run(action: () => Promise<unknown>, success?: string) {
    setActionError(null);
    setNotice(null);
    try {
      await action();
      if (success) setNotice(success);
    } catch (cause) {
      setActionError(
        cause instanceof ApiError
          ? (projectErrorMessages[cause.code as keyof typeof projectErrorMessages] ??
              describeApiError(cause))
          : 'Erreur inattendue.',
      );
    }
  }

  return (
    <article className="flex flex-col gap-6">
      <p>
        <Link href="/projects" className="inline-flex items-center gap-1 text-sm">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Tous les projets
        </Link>
      </p>
      {actionError && <Alert variant="destructive">{actionError}</Alert>}
      {notice && (
        <Alert variant="success" role="status">
          {notice}
        </Alert>
      )}

      {/* Le titre reste en place pendant la modification : on sait toujours ce qu'on édite. */}
      <div className="flex flex-wrap items-center gap-3">
        <h1>{project.name}</h1>
        {archived && <Badge variant="outline">Archivé</Badge>}
      </div>

      {editing ? (
        <ProjectForm
          defaultValues={{ name: project.name, description: project.description }}
          submitLabel="Enregistrer"
          onSubmit={async (values) => {
            setNotice(null);
            await update.mutateAsync(values);
            setEditing(false);
            setNotice('Modifications enregistrées.');
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <p className="text-muted-foreground whitespace-pre-wrap">
            {project.description || 'Aucune description.'}
          </p>

          <div className="flex flex-wrap gap-3">
            {!archived && (
              <Button
                onClick={() => {
                  setNotice(null);
                  setEditing(true);
                }}
              >
                Modifier
              </Button>
            )}
            <Button
              variant="outline"
              pending={update.isPending}
              onClick={() =>
                void run(
                  () => update.mutateAsync({ status: archived ? 'active' : 'archived' }),
                  archived ? 'Projet désarchivé.' : 'Projet archivé.',
                )
              }
            >
              {archived ? 'Désarchiver' : 'Archiver'}
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" pending={remove.isPending}>
                  Supprimer
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Supprimer le projet ?</AlertDialogTitle>
                  <AlertDialogDescription>
                    « {project.name} » sera supprimé définitivement.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Annuler</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() =>
                      void run(async () => {
                        await remove.mutateAsync();
                        router.push('/projects');
                      })
                    }
                  >
                    Supprimer définitivement
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </>
      )}
    </article>
  );
}
