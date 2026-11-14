import { Body, Controller, Get, HttpCode, Post, Put } from '@nestjs/common';
import {
  type Duel,
  type DuelListResponse,
  type LeagueProfile,
  type StartDuelRequest,
  startDuelRequestSchema,
  type UpdateLeagueDefenseRequest,
  updateLeagueDefenseRequestSchema,
} from '@runmon/contracts';
import { ZodValidationPipe } from '../../../common/validation/zod-validation.pipe.js';
import { type AuthenticatedUser, CurrentUser } from '../../auth/index.js';
import { LeagueService } from '../application/league.service.js';
import { toDuelDto, toLeagueProfileDto } from './league.mapper.js';

// Corps facultatif : sans corps, les premières créatures de l'équipe se battent.
const startDuelBody = new ZodValidationPipe(startDuelRequestSchema.default({}));

@Controller({ path: 'league', version: '1' })
export class LeagueController {
  constructor(private readonly league: LeagueService) {}

  @Get()
  async profile(@CurrentUser() user: AuthenticatedUser): Promise<LeagueProfile> {
    return toLeagueProfileDto(await this.league.profile(user.id));
  }

  @Put('defense')
  async updateDefense(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateLeagueDefenseRequestSchema))
    body: UpdateLeagueDefenseRequest,
  ): Promise<LeagueProfile> {
    return toLeagueProfileDto(await this.league.updateDefense(user.id, body));
  }

  /** 200 et non 201 : un duel déjà en cours est renvoyé tel quel. */
  @Post('duels')
  @HttpCode(200)
  async startDuel(
    @CurrentUser() user: AuthenticatedUser,
    @Body(startDuelBody) body: StartDuelRequest,
  ): Promise<Duel> {
    return toDuelDto(await this.league.startDuel(user.id, body), user.id);
  }

  @Get('duels')
  async duels(@CurrentUser() user: AuthenticatedUser): Promise<DuelListResponse> {
    return {
      items: (await this.league.listDuels(user.id)).map((duel) => toDuelDto(duel, user.id)),
    };
  }
}
