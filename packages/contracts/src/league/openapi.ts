import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import {
  duelListResponseSchema,
  duelSchema,
  leagueProfileSchema,
  startDuelRequestSchema,
  updateLeagueDefenseRequestSchema,
} from './schemas.js';

export function registerLeaguePaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/league',
    operationId: 'getLeagueProfile',
    tags: ['league'],
    summary: 'Mon classement et mon équipe de défense',
    security,
    responses: {
      200: { description: 'Profil de ligue.', content: json(leagueProfileSchema) },
      ...errorResponses(401, 409),
    },
  });

  registry.registerPath({
    method: 'put',
    path: '/api/v1/league/defense',
    operationId: 'updateLeagueDefense',
    tags: ['league'],
    summary: 'Choisir mon équipe de défense et son profil d’IA',
    description: 'Une à trois créatures du joueur, sans doublon ; sinon 409 `LEAGUE_INVALID_TEAM`.',
    security,
    request: { body: { content: json(updateLeagueDefenseRequestSchema) } },
    responses: {
      200: { description: 'Profil de ligue mis à jour.', content: json(leagueProfileSchema) },
      ...errorResponses(400, 401, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/league/duels',
    operationId: 'startDuel',
    tags: ['league'],
    summary: 'Lancer un duel contre l’équipe de défense d’un autre joueur',
    description:
      'Jouable partout, sans sortie. L’adversaire est choisi par le serveur parmi les ' +
      'classements proches ; toutes les créatures sont ramenées au niveau de la ligue. Un duel ' +
      'déjà en cours est renvoyé tel quel. Le combat se joue avec `POST /battles/{id}/turns`. ' +
      'Aucun adversaire → 409 `LEAGUE_NO_OPPONENT` ; équipe invalide → 409 `LEAGUE_INVALID_TEAM`. ' +
      'Avec `opponentId`, défi amical contre un membre de son équipe : hors classement et sans ' +
      'récompense ; autre joueur → 409 `LEAGUE_INVALID_OPPONENT`. Avec `revengeOf`, revanche ' +
      'contre l’auteur d’un duel classé perdu en défense : classée, hors quota, une fois, ' +
      'pendant 24 h ; duel inconnu ou d’un autre → 404 `LEAGUE_DUEL_NOT_FOUND`, revanche ' +
      'impossible → 409 `LEAGUE_REVENGE_UNAVAILABLE`.',
    security,
    request: { body: { content: json(startDuelRequestSchema), required: false } },
    responses: {
      200: { description: 'Duel engagé (ou déjà en cours).', content: json(duelSchema) },
      ...errorResponses(400, 401, 404, 409),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/league/duels',
    operationId: 'listDuels',
    tags: ['league'],
    summary: 'Mes derniers duels, en attaque et en défense',
    security,
    responses: {
      200: { description: 'Duels.', content: json(duelListResponseSchema) },
      ...errorResponses(401),
    },
  });
}
