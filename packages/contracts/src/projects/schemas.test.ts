import { describe, expect, it } from 'vitest';
import {
  createProjectRequestSchema,
  listProjectsQuerySchema,
  PROJECT_NAME_MAX_LENGTH,
  PROJECTS_PAGE_MAX,
  updateProjectRequestSchema,
} from './schemas.js';

describe('createProjectRequestSchema', () => {
  it('nettoie le nom et fournit une description vide par défaut', () => {
    expect(createProjectRequestSchema.parse({ name: '  Site vitrine  ' })).toEqual({
      name: 'Site vitrine',
      description: '',
    });
  });

  it('accepte un nom à la longueur maximale et refuse au-delà', () => {
    const at = 'a'.repeat(PROJECT_NAME_MAX_LENGTH);
    expect(createProjectRequestSchema.safeParse({ name: at }).success).toBe(true);
    expect(createProjectRequestSchema.safeParse({ name: `${at}a` }).success).toBe(false);
  });

  it('refuse un nom composé uniquement d’espaces', () => {
    expect(createProjectRequestSchema.safeParse({ name: '   ' }).success).toBe(false);
  });
});

describe('updateProjectRequestSchema', () => {
  it('exige au moins un champ', () => {
    expect(updateProjectRequestSchema.safeParse({}).success).toBe(false);
    expect(updateProjectRequestSchema.safeParse({ status: 'archived' }).success).toBe(true);
  });

  it('ignore les champs non modifiables', () => {
    const parsed = updateProjectRequestSchema.parse({ name: 'x', ownerId: 'autre' });
    expect(parsed).toEqual({ name: 'x' });
  });
});

describe('listProjectsQuerySchema', () => {
  it('convertit et borne la taille de page issue de la query string', () => {
    expect(listProjectsQuerySchema.parse({}).limit).toBe(20);
    expect(listProjectsQuerySchema.parse({ limit: '5' }).limit).toBe(5);
    expect(listProjectsQuerySchema.safeParse({ limit: '0' }).success).toBe(false);
    expect(
      listProjectsQuerySchema.safeParse({ limit: String(PROJECTS_PAGE_MAX + 1) }).success,
    ).toBe(false);
  });

  it('refuse un curseur qui n’est pas un identifiant', () => {
    expect(listProjectsQuerySchema.safeParse({ cursor: "1' OR 1=1" }).success).toBe(false);
  });
});
