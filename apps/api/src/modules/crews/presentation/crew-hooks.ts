import { Injectable, type OnModuleInit } from '@nestjs/common';
import { ActivitiesService } from '../../activities/index.js';
import { CrewRaidWatcher } from '../application/crew-raid-watcher.js';

/**
 * Branche le boss d'équipe sur les sorties, importées comprises : le module des
 * sorties ne connaît pas les équipes, il expose un point d'extension.
 */
@Injectable()
export class CrewHooks implements OnModuleInit {
  constructor(
    private readonly activities: ActivitiesService,
    private readonly raids: CrewRaidWatcher,
  ) {}

  onModuleInit(): void {
    this.activities.onRecordedRun((tx, run) =>
      this.raids.afterContribution(
        tx,
        run.ownerId,
        { distanceM: run.distanceM, at: run.startedAt },
        run.now,
      ),
    );
  }
}
