import { type CanActivate, type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SESSION_COOKIE_NAME } from '@runmon/contracts';
import type { Request } from 'express';
import { AppError } from '../../../common/errors/app-error.js';
import { ENV, type Env } from '../../../config/env.js';
import { AuthService } from '../application/auth.service.js';
import { type AuthenticatedRequest, IS_PUBLIC } from './auth.decorators.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Garde globale : identifie la session (en-tête `Authorization: Bearer` pour le
 * mobile, cookie httpOnly pour le web) et refuse la requête sinon.
 *
 * Elle authentifie seulement. L'autorisation (ce compte a-t-il le droit sur
 * cette ressource ?) est vérifiée par chaque cas d'usage.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const credentials = extractCredentials(request);
    if (!credentials) throw AppError.unauthenticated();

    // Protection CSRF : un cookie part automatiquement avec toute requête du
    // navigateur. Une écriture authentifiée par cookie doit donc venir d'une
    // origine autorisée. Le jeton Bearer, lui, n'est jamais envoyé implicitement.
    if (credentials.via === 'cookie' && !SAFE_METHODS.has(request.method)) {
      const origin = request.headers.origin;
      if (!origin || !this.env.CORS_ORIGINS.includes(origin)) {
        throw AppError.forbidden('Origine de la requête non autorisée.');
      }
    }

    const session = await this.auth.authenticate(credentials.token);
    if (!session) throw AppError.unauthenticated('Session invalide ou expirée.');

    (request as AuthenticatedRequest).auth = session;
    return true;
  }
}

function extractCredentials(request: Request): { token: string; via: 'bearer' | 'cookie' } | null {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    const token = header.slice('Bearer '.length).trim();
    return token ? { token, via: 'bearer' } : null;
  }
  const cookies = request.cookies as Record<string, unknown> | undefined;
  const cookie = cookies?.[SESSION_COOKIE_NAME];
  return typeof cookie === 'string' && cookie.length > 0 ? { token: cookie, via: 'cookie' } : null;
}
