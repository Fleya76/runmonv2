import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { CLIENT_PLATFORM_HEADER, CLIENT_VERSION_HEADER, ErrorCode } from '@runmon/contracts';
import type { Request } from 'express';
import { ENV, type Env } from '../../config/env.js';
import { AppError } from '../errors/app-error.js';

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

function parse(version: string): [number, number, number] | null {
  const match = SEMVER.exec(version);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/** Vrai si `version` est strictement inférieure à `minimum` (versions x.y.z). */
export function isOlderThan(version: string, minimum: string): boolean {
  const current = parse(version);
  const min = parse(minimum);
  if (!current || !min) return false;
  for (let i = 0; i < 3; i++) {
    if (current[i] !== min[i]) return (current[i] ?? 0) < (min[i] ?? 0);
  }
  return false;
}

/**
 * Refuse (426) les applications mobiles plus anciennes que `MOBILE_MIN_VERSION`.
 * Une application installée continue d'appeler l'API après chaque déploiement :
 * à n'utiliser que pour forcer une mise à jour réellement nécessaire.
 *
 * Les clients web et ceux qui n'envoient pas de version ne sont pas concernés ;
 * les sondes de santé restent toujours accessibles.
 */
@Injectable()
export class ClientVersionGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(context: ExecutionContext): boolean {
    const minimum = this.env.MOBILE_MIN_VERSION;
    const req = context.switchToHttp().getRequest<Request>();
    const platform = req.get(CLIENT_PLATFORM_HEADER);
    const version = req.get(CLIENT_VERSION_HEADER);
    const isNative = platform === 'ios' || platform === 'android';

    if (
      minimum &&
      isNative &&
      version &&
      !req.path.startsWith('/api/v1/health') &&
      isOlderThan(version, minimum)
    ) {
      throw new AppError(
        ErrorCode.ClientUpgradeRequired,
        426,
        'Cette version de l’application n’est plus prise en charge. Mettez-la à jour.',
      );
    }
    return true;
  }
}
