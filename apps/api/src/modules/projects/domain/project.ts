/**
 * Règles métier des projets, indépendantes de Nest, de Prisma et du HTTP.
 */

export type ProjectStatus = 'active' | 'archived';

export interface ProjectState {
  name: string;
  description: string;
  status: ProjectStatus;
}

export interface ProjectPatch {
  name?: string | undefined;
  description?: string | undefined;
  status?: ProjectStatus | undefined;
}

export type ProjectRuleViolation = 'ARCHIVED';

export type PatchDecision =
  { ok: true; changes: Partial<ProjectState> } | { ok: false; violation: ProjectRuleViolation };

/**
 * Décide des changements à appliquer à un projet.
 *
 * - Un projet archivé est en lecture seule : on peut seulement le désarchiver,
 *   éventuellement en le renommant dans la même opération.
 * - Seuls les champs qui changent réellement sont retournés (pas d'écriture inutile).
 */
export function decidePatch(current: ProjectState, patch: ProjectPatch): PatchDecision {
  const nextStatus = patch.status ?? current.status;
  const editsContent = patch.name !== undefined || patch.description !== undefined;

  if (current.status === 'archived' && nextStatus === 'archived' && editsContent) {
    return { ok: false, violation: 'ARCHIVED' };
  }

  const changes: Partial<ProjectState> = {};
  if (patch.name !== undefined && patch.name !== current.name) changes.name = patch.name;
  if (patch.description !== undefined && patch.description !== current.description) {
    changes.description = patch.description;
  }
  if (patch.status !== undefined && patch.status !== current.status) changes.status = patch.status;
  return { ok: true, changes };
}
