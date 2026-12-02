'use client';

import { ApiError } from '@runmon/api-client';
import type { ProjectStatus } from '@runmon/contracts';
import { FolderOpen, Loader2, Plus } from 'lucide-react';
import Link from 'next/link';
import { Alert, AlertAction, AlertDescription } from '@/shared/components/ui/alert';
import { Badge } from '@/shared/components/ui/badge';
import { Button } from '@/shared/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { describeApiError } from '@/shared/lib/form-errors';
import { cn } from '@/shared/lib/utils';
import { useProjectList } from '../api/projects-queries';

const filters: { label: string; status: ProjectStatus | undefined }[] = [
  { label: 'Tous', status: undefined },
  { label: 'Actifs', status: 'active' },
  { label: 'Archivés', status: 'archived' },
];

/** Le filtre vit dans l'URL : partageable, et conservé au retour arrière. */
export function ProjectList({ status }: { status: ProjectStatus | undefined }) {
  const {
    data,
    error,
    isPending,
    isError,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useProjectList(status);

  return (
    <section className="flex flex-col gap-6" aria-labelledby="projects-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="projects-title">Projets</h1>
        <Button asChild>
          <Link href="/projects/new" className="hover:no-underline">
            <Plus aria-hidden="true" />
            Nouveau projet
          </Link>
        </Button>
      </div>

      <nav aria-label="Filtrer les projets" className="flex flex-wrap gap-2">
        {filters.map((filter) => {
          const current = filter.status === status;
          return (
            <Link
              key={filter.label}
              href={filter.status ? `/projects?status=${filter.status}` : '/projects'}
              aria-current={current ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-10 items-center rounded-full border px-4 text-sm hover:no-underline focus-visible:rounded-full',
                current ? 'bg-foreground text-background' : 'text-foreground hover:bg-muted',
              )}
            >
              {filter.label}
            </Link>
          );
        })}
      </nav>

      {isPending && (
        <p
          role="status"
          aria-live="polite"
          className="text-muted-foreground flex items-center gap-2"
        >
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          Chargement des projets…
        </p>
      )}

      {isError && (
        <Alert variant="destructive">
          <AlertDescription>
            {error instanceof ApiError ? describeApiError(error) : 'Erreur inattendue.'}
          </AlertDescription>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Réessayer
            </Button>
          </AlertAction>
        </Alert>
      )}

      {data?.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 rounded-xl border border-dashed p-8 text-center">
          <FolderOpen aria-hidden="true" className="size-8" />
          <p>{status === 'archived' ? 'Aucun projet archivé.' : 'Aucun projet pour le moment.'}</p>
        </div>
      )}

      {data && data.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.map((project) => (
            <li key={project.id}>
              <Card className="h-full">
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center gap-2 text-lg font-bold">
                    <Link href={`/projects/${project.id}`}>{project.name}</Link>
                    {project.status === 'archived' && <Badge variant="outline">Archivé</Badge>}
                  </CardTitle>
                  {project.description && (
                    <CardDescription className="line-clamp-3 whitespace-pre-wrap">
                      {project.description}
                    </CardDescription>
                  )}
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {hasNextPage && (
        <Button
          variant="outline"
          className="self-start"
          pending={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          Afficher plus
        </Button>
      )}
    </section>
  );
}
