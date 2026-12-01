import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { errorResponses, json, sessionSecurity as security } from '../common/openapi.js';
import {
  createCrewRequestSchema,
  crewIdParamsSchema,
  crewInviteParamsSchema,
  crewListResponseSchema,
  crewMemberParamsSchema,
  crewRaidSchema,
  crewSchema,
  crewSummarySchema,
  listCrewsQuerySchema,
  myCrewResponseSchema,
} from './schemas.js';

export function registerCrewPaths(registry: OpenAPIRegistry): void {
  registry.registerPath({
    method: 'get',
    path: '/api/v1/crews',
    operationId: 'listCrews',
    tags: ['crews'],
    summary: 'Équipes à rejoindre',
    security,
    request: { query: listCrewsQuerySchema },
    responses: {
      200: { description: 'Équipes.', content: json(crewListResponseSchema) },
      ...errorResponses(400, 401),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/crews',
    operationId: 'createCrew',
    tags: ['crews'],
    summary: 'Créer une équipe',
    description:
      'Le créateur en devient le responsable. Déjà dans une équipe → 409 ' +
      '`CREW_ALREADY_MEMBER` ; nom déjà pris (sans tenir compte de la casse) → 409 ' +
      '`CREW_NAME_TAKEN`.',
    security,
    request: { body: { content: json(createCrewRequestSchema) } },
    responses: {
      201: { description: 'Équipe créée.', content: json(crewSchema) },
      ...errorResponses(400, 401, 409),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/crews/invites/{code}',
    operationId: 'getCrewByInvite',
    tags: ['crews'],
    summary: 'L’équipe d’un code d’invitation',
    description:
      'Pour l’afficher avant de la rejoindre (`POST /crews/{crewId}/join`). Espaces et casse ' +
      'ignorés. Code inconnu → 404 `CREW_INVITE_NOT_FOUND`. Limite stricte de débit.',
    security,
    request: { params: crewInviteParamsSchema },
    responses: {
      200: { description: 'L’équipe.', content: json(crewSummarySchema) },
      ...errorResponses(400, 401, 404, 429),
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/api/v1/crews/mine',
    operationId: 'getMyCrew',
    tags: ['crews'],
    summary: 'Mon équipe, ses membres et le boss de la semaine',
    security,
    responses: {
      200: { description: 'Mon équipe, ou `null`.', content: json(myCrewResponseSchema) },
      ...errorResponses(401),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/crews/{crewId}/join',
    operationId: 'joinCrew',
    tags: ['crews'],
    summary: 'Rejoindre une équipe',
    description:
      'Équipe inconnue → 404 `CREW_NOT_FOUND` ; complète (30 membres) → 409 `CREW_FULL` ; ' +
      'déjà dans une équipe → 409 `CREW_ALREADY_MEMBER` ; exclu de cette équipe depuis moins ' +
      'de 7 jours → 409 `CREW_EXCLUDED`.',
    security,
    request: { params: crewIdParamsSchema },
    responses: {
      200: { description: 'Équipe rejointe.', content: json(crewSchema) },
      ...errorResponses(401, 404, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/crews/leave',
    operationId: 'leaveCrew',
    tags: ['crews'],
    summary: 'Quitter mon équipe',
    description:
      'Si le responsable part, le membre le plus ancien le remplace ; une équipe vide est ' +
      'supprimée. Sans équipe → 409 `CREW_NOT_MEMBER`.',
    security,
    responses: {
      204: { description: 'Équipe quittée.' },
      ...errorResponses(401, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/crews/members/{playerId}/exclude',
    operationId: 'excludeCrewMember',
    tags: ['crews'],
    summary: 'Exclure un membre de mon équipe',
    description:
      'Réservé au responsable (sinon 403 `CREW_NOT_OWNER`). Sans équipe → 409 ' +
      '`CREW_NOT_MEMBER` ; joueur absent de l’équipe → 404 `CREW_MEMBER_NOT_FOUND` ; soi-même → ' +
      '409 `CREW_CANNOT_EXCLUDE_SELF`. L’exclu ne peut pas revenir avant 7 jours.',
    security,
    request: { params: crewMemberParamsSchema },
    responses: {
      204: { description: 'Membre exclu.' },
      ...errorResponses(401, 403, 404, 409),
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/api/v1/crews/raid/claim',
    operationId: 'claimCrewRaid',
    tags: ['crews'],
    summary: 'Prendre ma récompense du boss de la semaine',
    description:
      'Une fois par semaine et par joueur, quand le boss est vaincu ; sinon 409 ' +
      '`CREW_RAID_NOT_DONE`. Déjà prise : renvoyée telle quelle, sans nouveau crédit.',
    security,
    responses: {
      200: { description: 'État du raid après la récompense.', content: json(crewRaidSchema) },
      ...errorResponses(401, 409),
    },
  });
}
