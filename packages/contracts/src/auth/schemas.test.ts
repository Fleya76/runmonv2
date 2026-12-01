import { describe, expect, it } from 'vitest';
import {
  loginRequestSchema,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  registerRequestSchema,
} from './schemas.js';

const base = {
  email: 'ada@example.com',
  password: 'x'.repeat(PASSWORD_MIN_LENGTH),
  displayName: 'Ada',
};

describe('registerRequestSchema', () => {
  it('normalise l’adresse e-mail et applique le transport par défaut', () => {
    const parsed = registerRequestSchema.parse({ ...base, email: '  Ada@Example.COM ' });
    expect(parsed.email).toBe('ada@example.com');
    expect(parsed.transport).toBe('cookie');
  });

  it('accepte un mot de passe exactement aux bornes', () => {
    expect(registerRequestSchema.safeParse(base).success).toBe(true);
    expect(
      registerRequestSchema.safeParse({ ...base, password: 'x'.repeat(PASSWORD_MAX_LENGTH) })
        .success,
    ).toBe(true);
  });

  it('refuse un mot de passe hors bornes', () => {
    const short = 'x'.repeat(PASSWORD_MIN_LENGTH - 1);
    const long = 'x'.repeat(PASSWORD_MAX_LENGTH + 1);
    expect(registerRequestSchema.safeParse({ ...base, password: short }).success).toBe(false);
    expect(registerRequestSchema.safeParse({ ...base, password: long }).success).toBe(false);
  });

  it('refuse une adresse invalide et un nom vide', () => {
    expect(registerRequestSchema.safeParse({ ...base, email: 'pas-une-adresse' }).success).toBe(
      false,
    );
    expect(registerRequestSchema.safeParse({ ...base, displayName: '   ' }).success).toBe(false);
  });
});

describe('messages de validation', () => {
  /** Message affiché sous le champ : en français, sans jargon de validation. */
  const messageFor = (
    result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } },
    field: string,
  ) => result.error?.issues.find((issue) => issue.path[0] === field)?.message;

  it('explique en français un formulaire d’inscription vide', () => {
    const result = registerRequestSchema.safeParse({ email: '', password: '', displayName: '' });
    expect(messageFor(result, 'displayName')).toBe('Choisissez un nom affiché.');
    expect(messageFor(result, 'email')).toBe('Saisissez votre adresse e-mail.');
    expect(messageFor(result, 'password')).toBe(`Au moins ${PASSWORD_MIN_LENGTH} caractères.`);
  });

  it('donne un exemple seulement pour une adresse mal formée', () => {
    const result = registerRequestSchema.safeParse({ ...base, email: 'ada@' });
    expect(messageFor(result, 'email')).toBe(
      'Saisissez une adresse e-mail valide, par exemple nom@exemple.fr.',
    );
  });

  it('explique en français une connexion sans mot de passe', () => {
    const result = loginRequestSchema.safeParse({ email: base.email, password: '' });
    expect(messageFor(result, 'password')).toBe('Saisissez votre mot de passe.');
  });
});

describe('loginRequestSchema', () => {
  it('ne révèle pas la politique de mot de passe', () => {
    expect(loginRequestSchema.safeParse({ email: base.email, password: 'court' }).success).toBe(
      true,
    );
  });

  it('refuse un transport inconnu', () => {
    expect(
      loginRequestSchema.safeParse({ email: base.email, password: 'x', transport: 'jwt' }).success,
    ).toBe(false);
  });
});
