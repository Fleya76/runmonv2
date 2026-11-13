import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import {
  type Battle,
  battleIdParamsSchema,
  type BattleTurnRequest,
  battleTurnRequestSchema,
  dropIdParamsSchema,
} from '@runmon/contracts';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser } from '../../auth/index.js';
import { BattlesService } from '../application/battles.service.js';
import { toBattleDto } from './battle.mapper.js';

@Controller({ version: '1' })
export class BattlesController {
  constructor(private readonly battles: BattlesService) {}

  /** 200 et non 201 : un second appel renvoie le combat déjà engagé. */
  @Post('drops/:dropId/battle')
  @HttpCode(200)
  async startForDrop(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(dropIdParamsSchema)) params: { dropId: string },
  ): Promise<Battle> {
    return toBattleDto(await this.battles.startForDrop(user.id, params.dropId));
  }

  @Get('battles/:battleId')
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(battleIdParamsSchema)) params: { battleId: string },
  ): Promise<Battle> {
    return toBattleDto(await this.battles.get(user.id, params.battleId));
  }

  @Post('battles/:battleId/turns')
  @HttpCode(200)
  async play(
    @CurrentUser() user: AuthenticatedUser,
    @Param(new ZodValidationPipe(battleIdParamsSchema)) params: { battleId: string },
    @Body(new ZodValidationPipe(battleTurnRequestSchema)) body: BattleTurnRequest,
  ): Promise<Battle> {
    return toBattleDto(await this.battles.play(user.id, params.battleId, body));
  }
}
