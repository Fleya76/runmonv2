import { Injectable, type OnModuleInit } from '@nestjs/common';
import { BattlesService } from '../../battles/index.js';
import { LeagueService } from '../application/league.service.js';

/** Branche la ligue sur la fin des combats de duel (point d'extension des combats). */
@Injectable()
export class LeagueHooks implements OnModuleInit {
  constructor(
    private readonly league: LeagueService,
    private readonly battles: BattlesService,
  ) {}

  onModuleInit(): void {
    this.battles.onFinished('duel', (tx, record, result, now) =>
      this.league.onDuelBattleFinished(tx, record, result, now),
    );
  }
}
