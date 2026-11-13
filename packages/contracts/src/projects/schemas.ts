import { z } from 'zod';

export const ProjectErrorCode = {
  NotFound: 'PROJECT_NOT_FOUND',
  NameTaken: 'PROJECT_NAME_TAKEN',
  Archived: 'PROJECT_ARCHIVED',
} as const;

export const PROJECT_NAME_MAX_LENGTH = 120;
export const PROJECT_DESCRIPTION_MAX_LENGTH = 2000;
export const PROJECTS_PAGE_MAX = 100;

export const projectStatusSchema = z.enum(['active', 'archived']).meta({ id: 'ProjectStatus' });

export const projectNameSchema = z.string().trim().min(1).max(PROJECT_NAME_MAX_LENGTH);
export const projectDescriptionSchema = z.string().trim().max(PROJECT_DESCRIPTION_MAX_LENGTH);

export const projectSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    description: z.string(),
    status: projectStatusSchema,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'Project' });

export const projectIdParamsSchema = z.object({ projectId: z.uuid() });

export const listProjectsQuerySchema = z.object({
  status: projectStatusSchema.optional(),
  limit: z.coerce.number().int().min(1).max(PROJECTS_PAGE_MAX).default(20),
  /** Valeur `nextCursor` de la page précédente. */
  cursor: z.uuid().optional(),
});

export const projectListResponseSchema = z
  .object({
    items: z.array(projectSchema),
    /** `null` quand il n'y a plus de page. */
    nextCursor: z.uuid().nullable(),
  })
  .meta({ id: 'ProjectListResponse' });

export const createProjectRequestSchema = z
  .object({
    name: projectNameSchema,
    description: projectDescriptionSchema.default(''),
  })
  .meta({ id: 'CreateProjectRequest' });

/** Mise à jour partielle : seuls les champs présents sont modifiés. */
export const updateProjectRequestSchema = z
  .object({
    name: projectNameSchema.optional(),
    description: projectDescriptionSchema.optional(),
    status: projectStatusSchema.optional(),
  })
  .refine((patch) => Object.values(patch).some((value) => value !== undefined), {
    message: 'Au moins un champ à modifier est requis.',
  })
  .meta({ id: 'UpdateProjectRequest' });

export type ProjectStatus = z.infer<typeof projectStatusSchema>;
export type Project = z.infer<typeof projectSchema>;
export type ListProjectsQuery = z.output<typeof listProjectsQuerySchema>;
export type ProjectListResponse = z.infer<typeof projectListResponseSchema>;
export type CreateProjectRequest = z.output<typeof createProjectRequestSchema>;
export type CreateProjectInput = z.input<typeof createProjectRequestSchema>;
export type UpdateProjectRequest = z.output<typeof updateProjectRequestSchema>;
export type UpdateProjectInput = z.input<typeof updateProjectRequestSchema>;
