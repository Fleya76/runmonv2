import { Injectable, type OnModuleInit } from '@nestjs/common';
import { ActivitiesService } from '../../activities/index.js';
import { BattlesService } from '../../battles/index.js';
import { TerritoriesService } from '../application/territories.service.js';
import { toSiegeDto } from './territory.mapper.js';

/**
 * Branche la carte sur les sorties (captures, sièges) et sur la fin des
 * combats de siège. Les modules sorties et combats ne connaissent pas les
 * territoires : ils exposent des points d'extension.
 */
@Injectable()
export class TerritoryHooks implements OnModuleInit {
  constructor(
    private readonly territories: TerritoriesService,
    private readonly activities: ActivitiesService,
    private readonly battles: BattlesService,
  ) {}

  onModuleInit(): void {
    this.activities.onAcceptedRun(async (tx, run) => {
      const result = await this.territories.applyRun(
        tx,
        run.ownerId,
        run.activityId,
        run.points,
        run.now,
      );
      return {
        ...result.outcome,
        sieges: result.sieges.map((siege) => toSiegeDto(siege, run.ownerId)),
      };
    });
    this.battles.onFinished('siege', (tx, record, result, now) =>
      this.territories.onSiegeBattleFinished(tx, record, result, now),
    );
    this.battles.onFinished('assault', (tx, record, result, now) =>
      this.territories.onAssaultBattleFinished(tx, record, result, now),
    );
  }
}
