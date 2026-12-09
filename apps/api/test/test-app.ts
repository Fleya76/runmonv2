import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { inject } from 'vitest';
import { configureApp } from '../src/app.js';
import { AppModule } from '../src/app.module.js';
import { Mailer } from '../src/common/mail/mailer.js';
import { InMemoryMailer } from '../src/common/mail/mailers.js';
import { PushSender } from '../src/common/push/push-sender.js';
import { InMemoryPushSender } from '../src/common/push/push-senders.js';

export const WEB_ORIGIN = 'http://web.test';

const testEnv: Record<string, string> = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  WEB_APP_URL: WEB_ORIGIN,
  CORS_ORIGINS: WEB_ORIGIN,
  MAIL_TRANSPORT: 'memory',
  PUSH_TRANSPORT: 'memory',
  // Les tests lancent l'envoi des notifications eux-mêmes (PushDispatcher.dispatch).
  PUSH_DISPATCH_INTERVAL_MS: '0',
  // Les tests lancent le tour des rappels eux-mêmes (RemindersScheduler.run).
  REMINDER_INTERVAL_MS: '0',
  // Faux Strava en mémoire ; les tests lancent l'import eux-mêmes (StravaImporter.run).
  API_PUBLIC_URL: 'http://api.test',
  STRAVA_CLIENT_ID: '4242',
  STRAVA_CLIENT_SECRET: 'secret-de-test',
  STRAVA_TOKEN_KEY: Buffer.alloc(32, 7).toString('base64'),
  STRAVA_TRANSPORT: 'memory',
  STRAVA_WEBHOOK_VERIFY_TOKEN: 'verification-test',
  STRAVA_WEBHOOK_SUBSCRIPTION_ID: '777',
  STRAVA_RETURN_URL_PREFIXES: 'runmon://',
  STRAVA_IMPORT_INTERVAL_MS: '0',
  // Pas d'appel réseau sortant pendant les tests.
  WEATHER_PROVIDER: 'none',
  // Territoires partout ; un test de la zone pilote la fixe lui-même.
  TERRITORY_PILOT_AREA: '',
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

export function sentPushes(app: NestExpressApplication): InMemoryPushSender {
  const sender = app.get(PushSender);
  if (!(sender instanceof InMemoryPushSender)) throw new Error('PUSH_TRANSPORT=memory attendu');
  return sender;
}
