import { type ExecutionContext, Module, SetMetadata } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ENV, type Env } from '../../config/env.js';
import { ClientVersionGuard } from './client-version.js';

const SENSITIVE = 'rate-limit:sensitive';

/**
 * Route exposée aux attaques par force brute (connexion, réinitialisation…) :
 * soumise en plus à la limite stricte `AUTH_RATE_LIMIT_PER_MINUTE`.
 */
export const SensitiveRateLimit = () => SetMetadata(SENSITIVE, true);

function isSensitive(context: ExecutionContext): boolean {
  return Reflect.getMetadata(SENSITIVE, context.getHandler()) === true;
}

/**
 * Limitation de débit par IP, en mémoire : suffisant pour une instance unique.
 * Avec plusieurs instances, brancher un stockage partagé (Redis) le jour où le
 * besoin existe réellement.
 */
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        throttlers: [
          { name: 'default', ttl: 60_000, limit: 300 },
          {
            name: 'sensitive',
            ttl: 60_000,
            limit: env.AUTH_RATE_LIMIT_PER_MINUTE,
            skipIf: (context) => !isSensitive(context),
          },
        ],
      }),
    }),
  ],
  providers: [
    // Ordre d'exécution : limitation de débit, puis version minimale du client.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: ClientVersionGuard },
  ],
})
export class SecurityModule {}
