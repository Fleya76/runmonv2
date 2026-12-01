import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import {
  type ChooseStarterRequest,
  chooseStarterRequestSchema,
  type Creature,
  type Player,
  type UpdateAnalyticsConsentRequest,
  updateAnalyticsConsentRequestSchema,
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

  @Put('analytics')
  updateAnalytics(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateAnalyticsConsentRequestSchema))
    body: UpdateAnalyticsConsentRequest,
  ): Promise<Player> {
    return this.player.setAnalyticsConsent(user, body.enabled);
  }

  @Post('starter')
  async chooseStarter(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(chooseStarterRequestSchema)) body: ChooseStarterRequest,
  ): Promise<Creature> {
    return toCreatureDto(await this.player.chooseStarter(user.id, body.speciesId));
  }
}
