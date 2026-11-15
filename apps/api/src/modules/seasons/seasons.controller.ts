import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import type { Creature, Season } from '@runmon/contracts';
import { type AuthenticatedUser, CurrentUser } from '../auth/index.js';
import { toCreatureDto } from '../creatures/index.js';
import { type SeasonView, SeasonsService } from './seasons.service.js';

function toSeasonDto(season: SeasonView): Season {
  return {
    index: season.index,
    startsAt: season.startsAt.toISOString(),
    endsAt: season.endsAt.toISOString(),
    legendary: { ...season.legendary },
    lastSeason: season.lastSeason ? { ...season.lastSeason } : null,
  };
}

@Controller({ path: 'season', version: '1' })
export class SeasonsController {
  constructor(private readonly seasons: SeasonsService) {}

  @Get()
  async get(@CurrentUser() user: AuthenticatedUser): Promise<Season> {
    return toSeasonDto(await this.seasons.get(user.id));
  }

  @Post('legendary/claim')
  @HttpCode(200)
  async claimLegendary(@CurrentUser() user: AuthenticatedUser): Promise<Creature> {
    return toCreatureDto(await this.seasons.claimLegendary(user.id));
  }

  @Post('reward/claim')
  @HttpCode(200)
  async claimReward(@CurrentUser() user: AuthenticatedUser): Promise<Season> {
    return toSeasonDto(await this.seasons.claimReward(user.id));
  }
}
