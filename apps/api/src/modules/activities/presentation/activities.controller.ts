import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  activityIdParamsSchema,
  type ActivityListResponse,
  type ActivityResult,
  type ClaimDropRequest,
  claimDropRequestSchema,
  type ClaimDropResponse,
  type CreateActivityRequest,
  createActivityRequestSchema,
  dropIdParamsSchema,
  type DropListResponse,
  type ListActivitiesQuery,
  listActivitiesQuerySchema,
} from '@runmon/contracts';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser } from '../../auth/index.js';
import { toCreatureDto } from '../../creatures/index.js';
import { ActivitiesService } from '../application/activities.service.js';
import { DropsService } from '../application/drops.service.js';
import { toActivityDto, toActivityResultDto, toDropDto } from './activity.mapper.js';

@Controller({ path: 'activities', version: '1' })
export class ActivitiesController {
  constructor(private readonly activities: ActivitiesService) {}

  /** 200 et non 201 : un renvoi de la même sortie redonne le même résultat. */
  @Post()
  @HttpCode(200)
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createActivityRequestSchema)) body: CreateActivityRequest,
  ): Promise<ActivityResult> {
    return toActivityResultDto(await this.activities.submit(user.id, body));
  }

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listActivitiesQuerySchema)) query: ListActivitiesQuery,
  ): Promise<ActivityListResponse> {
    const page = await this.activities.list(user.id, query);
    return { items: page.items.map(toActivityDto), nextCursor: page.nextCursor };
  }

  @Get(':activityId')
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(activityIdParamsSchema)) params: { activityId: string },
  ): Promise<ActivityResult> {
    return toActivityResultDto(await this.activities.get(user.id, params.activityId));
  }
}

@Controller({ path: 'drops', version: '1' })
export class DropsController {
  constructor(private readonly drops: DropsService) {}

  @Get()
  async listPending(@CurrentUser() user: AuthenticatedUser): Promise<DropListResponse> {
    return { items: (await this.drops.listPending(user.id)).map(toDropDto) };
  }

  @Post(':dropId/claim')
  @HttpCode(200)
  async claim(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(dropIdParamsSchema)) params: { dropId: string },
    @Body(new ZodValidationPipe(claimDropRequestSchema)) body: ClaimDropRequest,
  ): Promise<ClaimDropResponse> {
    const result = await this.drops.claim(user.id, params.dropId, body.decision);
    return {
      drop: toDropDto(result.drop),
      creature: result.creature ? toCreatureDto(result.creature) : null,
    };
  }
}
