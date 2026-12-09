import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

const valid = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://user:secret@localhost:5432/db',
  WEB_APP_URL: 'http://localhost:3001',
};

const production = {
  ...valid,
  NODE_ENV: 'production',
  MAIL_TRANSPORT: 'smtp',
  SMTP_URL: 'smtp://user:pass@smtp.example.com:587',
  PUSH_TRANSPORT: 'expo',
};

function errorMessage(source: Record<string, string>): string {
  try {
    parseEnv(source);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('Configuration acceptée à tort');
}

describe('TERRITORY_PILOT_AREA', () => {
  it('est coupée par défaut, et quand elle est vide', () => {
    expect(parseEnv(valid).TERRITORY_PILOT_AREA).toBeNull();
    expect(parseEnv({ ...valid, TERRITORY_PILOT_AREA: ' ' }).TERRITORY_PILOT_AREA).toBeNull();
  });

  it('lit un rectangle minLat,minLon,maxLat,maxLon', () => {
    const env = parseEnv({ ...valid, TERRITORY_PILOT_AREA: '49.33, 0.95, 49.52, 1.25' });
    expect(env.TERRITORY_PILOT_AREA).toEqual({
      minLat: 49.33,
      minLon: 0.95,
      maxLat: 49.52,
      maxLon: 1.25,
    });
  });

  it.each(['49.3,0.9,49.5', '49.5,0.9,49.3,1.2', 'a,b,c,d', '49.3,0.9,91,1.2', '1,2,3,4,5'])(
    'refuse « %s »',
    (value) => {
      expect(errorMessage({ ...valid, TERRITORY_PILOT_AREA: value })).toContain(
        'TERRITORY_PILOT_AREA',
      );
    },
  );
});

describe('parseEnv', () => {
  it('applique les valeurs par défaut', () => {
    const env = parseEnv(valid);
    expect(env.PORT).toBe(3000);
    expect(env.LOG_LEVEL).toBe('info');
    expect(env.CORS_ORIGINS).toEqual([]);
    expect(env.SESSION_TTL_DAYS).toBe(30);
    expect(env.MAIL_TRANSPORT).toBe('log');
  });

  it('découpe la liste des origines CORS', () => {
    const env = parseEnv({ ...valid, CORS_ORIGINS: 'http://a.test, http://b.test,' });
    expect(env.CORS_ORIGINS).toEqual(['http://a.test', 'http://b.test']);
  });

  it("refuse une URL de base qui n'est pas PostgreSQL", () => {
    expect(errorMessage({ ...valid, DATABASE_URL: 'mysql://localhost/db' })).toContain(
      'DATABASE_URL',
    );
  });

  it('refuse un environnement inconnu', () => {
    expect(errorMessage({ ...valid, NODE_ENV: 'prod' })).toContain('NODE_ENV');
  });

  it("ne divulgue pas les valeurs dans le message d'erreur", () => {
    const message = errorMessage({ ...valid, DATABASE_URL: 'mysql://user:secret@localhost/db' });
    expect(message).toContain('DATABASE_URL');
    expect(message).not.toContain('secret');
  });

  it('active la documentation hors production, sauf avis contraire', () => {
    expect(parseEnv(valid).API_DOCS_ENABLED).toBe(true);
    expect(parseEnv(production).API_DOCS_ENABLED).toBe(false);
    expect(parseEnv({ ...production, API_DOCS_ENABLED: 'true' }).API_DOCS_ENABLED).toBe(true);
  });

  it('rend le cookie Secure par défaut hors développement', () => {
    expect(parseEnv(valid).COOKIE_SECURE).toBe(false);
    expect(parseEnv(production).COOKIE_SECURE).toBe(true);
  });

  it('interdit en production un cookie non Secure et des e-mails non envoyés', () => {
    expect(errorMessage({ ...production, COOKIE_SECURE: 'false' })).toContain('COOKIE_SECURE');
    expect(errorMessage({ ...production, MAIL_TRANSPORT: 'log' })).toContain('MAIL_TRANSPORT');
  });

  it('interdit en production des notifications push non envoyées', () => {
    expect(errorMessage({ ...production, PUSH_TRANSPORT: 'log' })).toContain('PUSH_TRANSPORT');
    expect(parseEnv(production).PUSH_DISPATCH_INTERVAL_MS).toBe(10_000);
  });

  it('exige SMTP_URL avec le transport smtp', () => {
    expect(errorMessage({ ...valid, MAIL_TRANSPORT: 'smtp' })).toContain('SMTP_URL');
  });
});
