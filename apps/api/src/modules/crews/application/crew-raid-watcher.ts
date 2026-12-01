import { Injectable } from '@nestjs/common';
import { raidBossType, raidHp, raidPoints } from '@runmon/game-core';
import type { Prisma } from '../../../generated/prisma/client.js';
import { notices, NotificationsService } from '../../notifications/index.js';
import { raidJustDefeated, raidWeek } from '../domain/raid-week.js';
import { CrewsRepository, type MemberWeek } from '../infrastructure/crews.repository.js';

/** Ce qu'un événement ajoute aux dégâts d'un joueur : une sortie, ou une victoire. */
export interface RaidContribution {
  distanceM?: number;
  wins?: number;
  /** Date de l'événement (début de la sortie) : hors de la semaine en cours, rien à faire. */
  at: Date;
}

const sum = (weeks: Map<string, MemberWeek>) =>
  [...weeks.values()].reduce((total, week) => total + raidPoints(week), 0);

/**
 * Prévient l'équipe quand le boss de la semaine tombe (ADR 0019). Appelé dans la
 * transaction de chaque contribution (sortie, duel classé ou assaut gagné), après
 * son écriture : seules des lectures et une mise en file sans doublon s'y ajoutent.
 *
 * Deux contributions simultanées qui franchissent la barre ensemble ne se voient
 * pas : la notification peut alors manquer, jamais être envoyée deux fois.
 */
@Injectable()
export class CrewRaidWatcher {
  constructor(
    private readonly crews: CrewsRepository,
    private readonly notifications: NotificationsService,
  ) {}

  async afterContribution(
    tx: Prisma.TransactionClient,
    playerId: string,
    contribution: RaidContribution,
    now: Date,
  ): Promise<void> {
    const week = raidWeek(now);
    if (contribution.at < week.start || contribution.at >= week.end) return;
    const crew = await this.crews.findByMember(playerId, tx);
    if (!crew) return;

    const weeks = await this.crews.weekOf(
      crew.members.map((member) => member.playerId),
      week.start,
      week.end,
      tx,
    );
    const hp = raidHp(crew.members.length);
    const after = sum(weeks);
    const mine = weeks.get(playerId) ?? { distanceM: 0, wins: 0 };
    const withoutThis = {
      distanceM: Math.max(0, mine.distanceM - (contribution.distanceM ?? 0)),
      wins: Math.max(0, mine.wins - (contribution.wins ?? 0)),
    };
    const before = after - raidPoints(mine) + raidPoints(withoutThis);
    if (!raidJustDefeated({ before, after, hp })) return;

    for (const member of crew.members) {
      const notice = notices.crewRaidDone({
        playerId: member.playerId,
        crewId: crew.id,
        crewName: crew.name,
        week: week.index,
        bossType: raidBossType(week.index),
      });
      await this.notifications.notify(tx, member.playerId, notice, now);
    }
  }
}
