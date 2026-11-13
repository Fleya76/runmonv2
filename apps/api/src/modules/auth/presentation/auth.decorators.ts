import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedSession } from '../application/auth.service.js';

export const IS_PUBLIC = 'auth:isPublic';

/**
 * Toutes les routes exigent une session par défaut ; `@Public()` est l'exception
 * explicite (santé, inscription, connexion…).
 */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export type AuthenticatedRequest = Request & { auth: AuthenticatedSession };

/** Utilisateur authentifié, toujours issu de la session vérifiée par le serveur. */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<AuthenticatedRequest>().auth.user;
});

/** Session courante (pour la déconnexion). */
export const CurrentSession = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<AuthenticatedRequest>().auth;
});
