import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { ENV, type Env } from '../../config/env.js';

export const CORRELATION_HEADER = 'x-request-id';

// Un identifiant fourni par l'appelant (proxy, client mobile) est conservé
// s'il est raisonnable ; sinon on en génère un. Il est renvoyé dans la réponse
// et figure dans chaque ligne de log ainsi que dans le corps des erreurs.
const acceptableCorrelationId = /^[\w-]{8,64}$/;

/** Champs jamais écrits en clair dans les logs. */
export const redactedPaths = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
];

@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        pinoHttp: {
          level: env.LOG_LEVEL,
          genReqId: (req, res) => {
            const incoming = req.headers[CORRELATION_HEADER];
            const id =
              typeof incoming === 'string' && acceptableCorrelationId.test(incoming)
                ? incoming
                : randomUUID();
            res.setHeader(CORRELATION_HEADER, id);
            return id;
          },
          customAttributeKeys: { reqId: 'correlationId' },
          redact: { paths: redactedPaths, censor: '[masqué]' },
          autoLogging: { ignore: (req) => req.url?.startsWith('/api/v1/health') ?? false },
          ...(env.NODE_ENV === 'development'
            ? { transport: { target: 'pino-pretty', options: { singleLine: true } } }
            : {}),
        },
      }),
    }),
  ],
})
export class LoggingModule {}
