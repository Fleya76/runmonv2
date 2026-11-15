import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import { creatureSchema } from '../creatures/schemas.js';
import { seasonSchema } from './schemas.js';

export function registerSeasonPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/season',
    operationId: 'getSeason',
    tags: ['season'],
    summary: 'La saison en cours, la quête du légendaire et la récompense de la saison passée',
    security,
    responses: {
      200: { description: 'Saison.', content: json(seasonSchema) },
      ...errorResponses(401, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/season/legendary/claim',
    operationId: 'claimSeasonLegendary',
    tags: ['season'],
    summary: 'Recevoir le légendaire de la saison',
    description:
      'Quête non terminée → 409 `SEASON_LEGENDARY_NOT_READY` ; déjà reçu → 409 ' +
      '`SEASON_LEGENDARY_ALREADY_CLAIMED` ; ni place en équipe ni en réserve → 409 ' +
      '`CREATURE_RESERVE_FULL`.',
    security,
    responses: {
      200: { description: 'Le légendaire, ajouté aux créatures.', content: json(creatureSchema) },
      ...errorResponses(401, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/season/reward/claim',
    operationId: 'claimSeasonReward',
    tags: ['season'],
    summary: 'Prendre la récompense de ma saison de ligue précédente',
    description:
      'Des Foulées selon la division atteinte. Aucune saison à récompenser → 409 ' +
      '`SEASON_NO_REWARD`. Déjà prise : renvoyée telle quelle, sans nouveau crédit.',
    security,
    responses: {
      200: { description: 'Saison, récompense prise.', content: json(seasonSchema) },
      ...errorResponses(401, 409),
    },
  });
}
