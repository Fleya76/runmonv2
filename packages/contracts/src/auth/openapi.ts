import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json, sessionSecurity } from '../common/openapi.js';
import {
  authResponseSchema,
  loginRequestSchema,
  meResponseSchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  registerRequestSchema,
  SESSION_COOKIE_NAME,
} from './schemas.js';

export function registerAuthPaths(registry: OpenAPIRegistry): void {
  registry.registerComponent('securitySchemes', 'sessionCookie', {
    type: 'apiKey',
    in: 'cookie',
    name: SESSION_COOKIE_NAME,
  });
  registry.registerComponent('securitySchemes', 'bearer', { type: 'http', scheme: 'bearer' });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/register',
    operationId: 'register',
    tags: ['auth'],
    summary: 'Créer un compte et ouvrir une session',
    description: 'Effet de bord : crée un utilisateur et une session.',
    request: { body: { content: json(registerRequestSchema) } },
    responses: {
      201: { description: 'Compte créé.', content: json(authResponseSchema) },
      ...errorResponses(400, 409, 429),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/login',
    operationId: 'login',
    tags: ['auth'],
    summary: 'Ouvrir une session',
    description:
      'Identifiants invalides → 401 `INVALID_CREDENTIALS`, que le compte existe ou non. ' +
      'Avec `transport: "cookie"`, la session est posée dans un cookie httpOnly.',
    request: { body: { content: json(loginRequestSchema) } },
    responses: {
      200: { description: 'Session ouverte.', content: json(authResponseSchema) },
      ...errorResponses(400, 401, 429),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/logout',
    operationId: 'logout',
    tags: ['auth'],
    summary: 'Fermer la session courante',
    security: sessionSecurity,
    responses: {
      204: { description: 'Session révoquée.' },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/auth/me',
    operationId: 'getMe',
    tags: ['auth'],
    summary: 'Utilisateur connecté',
    security: sessionSecurity,
    responses: {
      200: { description: 'Utilisateur de la session.', content: json(meResponseSchema) },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/password-reset/request',
    operationId: 'requestPasswordReset',
    tags: ['auth'],
    summary: 'Demander un lien de réinitialisation',
    description:
      'Répond toujours 202, que l’adresse corresponde à un compte ou non. ' +
      'Effet de bord : envoie un e-mail si le compte existe.',
    request: { body: { content: json(passwordResetRequestSchema) } },
    responses: {
      202: { description: 'Demande prise en compte.' },
      ...errorResponses(400, 429),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/auth/password-reset/confirm',
    operationId: 'confirmPasswordReset',
    tags: ['auth'],
    summary: 'Choisir un nouveau mot de passe',
    description:
      'Effet de bord : révoque toutes les sessions du compte. ' +
      'Jeton inconnu, expiré ou déjà utilisé → 400 `INVALID_RESET_TOKEN`.',
    request: { body: { content: json(passwordResetConfirmSchema) } },
    responses: {
      204: { description: 'Mot de passe modifié.' },
      ...errorResponses(400, 429),
    },
  });
}
