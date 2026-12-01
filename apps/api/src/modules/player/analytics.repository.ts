import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/database/prisma.service.js';

const DAY_MS = 24 * 3600 * 1000;

/** Jour UTC d'un instant, tel que stocké dans `player_active_days.day`. */
export function utcDay(now: Date): Date {
  return new Date(Math.floor(now.getTime() / DAY_MS) * DAY_MS);
}

/**
 * Mesure de rétention (ADR 0031) : accord du joueur et jours d'ouverture de l'app.
 * Rien n'est noté sans accord ; retirer son accord efface ce qui a été noté.
 */
@Injectable()
export class AnalyticsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async consent(playerId: string): Promise<boolean | null> {
    const player = await this.prisma.player.findUnique({
      where: { userId: playerId },
      select: { analyticsConsent: true },
    });
    return player?.analyticsConsent ?? null;
  }

  /** `false` si le joueur n'existe pas (starter pas encore choisi). */
  setConsent(playerId: string, enabled: boolean, now: Date): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.player.updateMany({
        where: { userId: playerId },
        data: { analyticsConsent: enabled, analyticsConsentAt: now },
      });
      if (count === 0) return false;
      if (enabled) {
        await tx.playerActiveDay.createMany({
          data: [{ playerId, day: utcDay(now) }],
          skipDuplicates: true,
        });
      } else {
        await tx.playerActiveDay.deleteMany({ where: { playerId } });
      }
      return true;
    });
  }

  /** Note le jour d'ouverture ; sans effet sans accord ou si le jour est déjà noté. */
  async markActive(playerId: string, now: Date): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO player_active_days (player_id, day)
      SELECT user_id, ${utcDay(now)}::date FROM players
      WHERE user_id = ${playerId}::uuid AND analytics_consent IS TRUE
      ON CONFLICT DO NOTHING`;
  }
}
