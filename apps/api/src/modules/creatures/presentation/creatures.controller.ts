import { Body, Controller, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import {
  type BestiaryResponse,
  type Creature,
  creatureIdParamsSchema,
  type CreatureListResponse,
  evolveCreatureRequestSchema,
  type ListCreaturesQuery,
  listCreaturesQuerySchema,
  type MoveCreatureRequest,
  moveCreatureRequestSchema,
  type SpeciesListResponse,
} from '@runmon/contracts';
import { RULES_VERSION, SPECIES } from '@runmon/game-core';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser } from '../../auth/index.js';
import { CreaturesService } from '../application/creatures.service.js';
import { toCreatureDto, toSpeciesDto } from './creature.mapper.js';

const creatureId = new ZodValidationPipe(creatureIdParamsSchema);
// Corps facultatif : sans corps, l'évolution se fait par la condition de course seule.
const evolveBody = new ZodValidationPipe(
  evolveCreatureRequestSchema.default({ useEssences: false }),
);

@Controller({ path: 'species', version: '1' })
export class SpeciesController {
  @Get()
  list(): SpeciesListResponse {
    return { rulesVersion: RULES_VERSION, items: SPECIES.map(toSpeciesDto) };
  }
}

@Controller({ path: 'bestiary', version: '1' })
export class BestiaryController {
  constructor(private readonly creatures: CreaturesService) {}

  @Get()
  async get(@CurrentUser() user: AuthenticatedUser): Promise<BestiaryResponse> {
    return { rulesVersion: RULES_VERSION, ...(await this.creatures.bestiary(user.id)) };
  }
}

@Controller({ path: 'creatures', version: '1' })
export class CreaturesController {
  constructor(private readonly creatures: CreaturesService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(listCreaturesQuerySchema)) query: ListCreaturesQuery,
  ): Promise<CreatureListResponse> {
    return { items: (await this.creatures.list(user.id, query)).map(toCreatureDto) };
  }

  @Get(':creatureId')
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Param(creatureId) params: { creatureId: string },
  ): Promise<Creature> {
    return toCreatureDto(await this.creatures.get(user.id, params.creatureId));
  }

  @Post(':creatureId/activate')
  @HttpCode(200)
  async activate(
    @CurrentUser() user: AuthenticatedUser,
    @Param(creatureId) params: { creatureId: string },
  ): Promise<Creature> {
    return toCreatureDto(await this.creatures.activate(user.id, params.creatureId));
  }

  @Post(':creatureId/move')
  @HttpCode(200)
  async move(
    @CurrentUser() user: AuthenticatedUser,
    @Param(creatureId) params: { creatureId: string },
    @Body(new ZodValidationPipe(moveCreatureRequestSchema)) body: MoveCreatureRequest,
  ): Promise<Creature> {
    return toCreatureDto(await this.creatures.move(user.id, params.creatureId, body.location));
  }

  @Post(':creatureId/evolve')
  @HttpCode(200)
  async evolve(
    @CurrentUser() user: AuthenticatedUser,
    @Param(creatureId) params: { creatureId: string },
    @Body(evolveBody) body: { useEssences: boolean },
  ): Promise<Creature> {
    return toCreatureDto(
      await this.creatures.evolve(user.id, params.creatureId, { useEssences: body.useEssences }),
    );
  }
}
