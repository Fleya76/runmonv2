import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  type ChooseStarterRequest,
  chooseStarterRequestSchema,
  type Creature,
  type Player,
} from '@runmon/contracts';
import { ZodValidationPipe } from '../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser } from '../auth/index.js';
import { toCreatureDto } from '../creatures/index.js';
import { PlayerService } from './player.service.js';

@Controller({ path: 'player', version: '1' })
export class PlayerController {
  constructor(private readonly player: PlayerService) {}

  @Get()
  get(@CurrentUser() user: AuthenticatedUser): Promise<Player> {
    return this.player.get(user);
  }

  @Post('starter')
  async chooseStarter(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(chooseStarterRequestSchema)) body: ChooseStarterRequest,
  ): Promise<Creature> {
    return toCreatureDto(await this.player.chooseStarter(user.id, body.speciesId));
  }
}
