import { VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { HttpExceptionFilter } from './common/errors/http-exception.filter.js';
import { CORRELATION_HEADER } from './common/logging/logging.module.js';
import { ENV, type Env } from './config/env.js';

/**
 * Configuration HTTP commune au serveur réel et aux tests d'intégration :
 * les tests vérifient exactement ce qui tourne en production.
 */
export function configureApp<T extends NestExpressApplication>(app: T): T {
  const env = app.get<Env>(ENV);

  app.useLogger(app.get(Logger));
  app.set('trust proxy', env.TRUST_PROXY_HOPS);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cookieParser());
  // Une sortie envoie son tracé GPS : jusqu'à 20 000 points, soit environ 1,5 Mo de JSON.
  // La limite par défaut (100 ko) ne suffit pas ; elle reste bornée pour l'API entière.
  app.useBodyParser('json', { limit: '2mb' });
  app.enableCors({
    origin: env.CORS_ORIGINS,
    credentials: true,
    exposedHeaders: [CORRELATION_HEADER],
  });
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI });
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableShutdownHooks();

  return app;
}
