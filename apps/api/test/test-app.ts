import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { inject } from 'vitest';
import { configureApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { Mailer } from '../src/common/mail/mailer.js';
import { InMemoryMailer } from '../src/common/mail/mailers.js';

export const WEB_ORIGIN = 'http://web.test';

const testEnv: Record<string, string> = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  WEB_APP_URL: WEB_ORIGIN,
  CORS_ORIGINS: WEB_ORIGIN,
  MAIL_TRANSPORT: 'memory',
  // Pas d'appel réseau sortant pendant les tests.
  WEATHER_PROVIDER: 'none',
  // Les tests enchaînent beaucoup de connexions depuis la même IP ; la
  // limitation de débit est testée à part avec une limite basse.
  AUTH_RATE_LIMIT_PER_MINUTE: '10000',
};

/**
 * Démarre l'application complète (mêmes modules, middlewares et gardes qu'en
 * production), branchée sur la base de test de l'exécution.
 */
export async function createTestApp(
  overrides: Record<string, string> = {},
): Promise<NestExpressApplication> {
  Object.assign(process.env, testEnv, overrides, { DATABASE_URL: inject('databaseUrl') });

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = configureApp(
    moduleRef.createNestApplication<NestExpressApplication>({ bufferLogs: true }),
  );
  await app.init();
  return app;
}

export function sentMails(app: NestExpressApplication): InMemoryMailer {
  const mailer = app.get(Mailer);
  if (!(mailer instanceof InMemoryMailer)) throw new Error('MAIL_TRANSPORT=memory attendu');
  return mailer;
}
