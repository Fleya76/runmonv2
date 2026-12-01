import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  type CreateCrewRequest,
  createCrewRequestSchema,
  type Crew,
  crewIdParamsSchema,
  crewInviteParamsSchema,
  type CrewListResponse,
  crewMemberParamsSchema,
  type CrewRaid,
  type CrewSummary,
  type ListCrewsQuery,
  listCrewsQuerySchema,
  type MyCrewResponse,
} from '@runmon/contracts';
import { RULES } from '@runmon/game-core';
import { SensitiveRateLimit } from '../../../common/security/security.module.js';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser } from '../../auth/index.js';
import { type CrewView, CrewsService, type RaidView } from '../application/crews.service.js';

const MAX = RULES.crew.maxMembers;

function toRaidDto(raid: RaidView): CrewRaid {
  return {
    weekStart: raid.weekStart.toISOString().slice(0, 10),
    bossType: raid.bossType,
    hp: raid.hp,
    damage: raid.damage,
    done: raid.done,
    claimed: raid.claimed,
    reward: { ...RULES.crew.raid.reward },
  };
}

function toCrewDto({ crew, points, raid }: CrewView, viewerId: string): Crew {
  return {
    id: crew.id,
    name: crew.name,
    tag: crew.tag,
    inviteCode: crew.inviteCode,
    memberCount: crew.members.length,
    maxMembers: MAX,
    members: crew.members.map((member) => ({
      playerId: member.playerId,
      displayName: member.player.user.displayName,
      activeCreature: member.player.user.creatures[0] ?? null,
      role: member.role,
      raidPoints: points.get(member.playerId) ?? 0,
      isMe: member.playerId === viewerId,
    })),
    raid: toRaidDto(raid),
  };
}

@Controller({ path: 'crews', version: '1' })
export class CrewsController {
  constructor(private readonly crews: CrewsService) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(listCrewsQuerySchema)) query: ListCrewsQuery,
  ): Promise<CrewListResponse> {
    const items = await this.crews.list(query.search);
    return { items: items.map((crew) => ({ ...crew, maxMembers: MAX })) };
  }

  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createCrewRequestSchema)) body: CreateCrewRequest,
  ): Promise<Crew> {
    return toCrewDto(await this.crews.create(user.id, body), user.id);
  }

  // Un code se devine mal (27⁶ possibilités) ; la limite stricte empêche de les énumérer.
  @Get('invites/:code')
  @SensitiveRateLimit()
  async byInvite(
    @Param(new ZodValidationPipe(crewInviteParamsSchema)) params: { code: string },
  ): Promise<CrewSummary> {
    return { ...(await this.crews.byInviteCode(params.code)), maxMembers: MAX };
  }

  @Get('mine')
  async mine(@CurrentUser() user: AuthenticatedUser): Promise<MyCrewResponse> {
    const view = await this.crews.mine(user.id);
    return { crew: view ? toCrewDto(view, user.id) : null };
  }

  @Post('leave')
  @HttpCode(204)
  async leave(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    await this.crews.leave(user.id);
  }

  @Post('members/:playerId/exclude')
  @HttpCode(204)
  async exclude(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(crewMemberParamsSchema)) params: { playerId: string },
  ): Promise<void> {
    await this.crews.exclude(user.id, params.playerId);
  }

  @Post('raid/claim')
  @HttpCode(200)
  async claimRaid(@CurrentUser() user: AuthenticatedUser): Promise<CrewRaid> {
    return toRaidDto(await this.crews.claimRaid(user.id));
  }

  @Post(':crewId/join')
  @HttpCode(200)
  async join(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(crewIdParamsSchema)) params: { crewId: string },
  ): Promise<Crew> {
    return toCrewDto(await this.crews.join(user.id, params.crewId), user.id);
  }
}
