import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { Prisma, type StravaImportStatus } from '../../../generated/prisma/client.js';

export type ConnectionRecord = Prisma.StravaConnectionGetPayload<object>;

export interface ClaimedImport {
  id: string;
  playerId: string;
  stravaActivityId: bigint;
  attempts: number;
}

/** Ce compte Strava est déjà relié à un autre joueur. */
export class AthleteAlreadyLinkedError extends Error {}

@Injectable()
export class StravaRepository {
  constructor(private readonly prisma: PrismaService) {}

  // --- Autorisation ----------------------------------------------------------

  async saveState(stateHash: string, playerId: string, returnUrl: string, expiresAt: Date) {
    await this.prisma.stravaAuthState.create({
      data: { stateHash, playerId, returnUrl, expiresAt },
    });
  }

  /** Consomme une demande d'autorisation : un `state` ne sert qu'une fois. */
  async takeState(stateHash: string) {
    return this.prisma.$transaction(async (tx) => {
      const state = await tx.stravaAuthState.findUnique({ where: { stateHash } });
      if (state) await tx.stravaAuthState.delete({ where: { stateHash } });
      return state;
    });
  }

  async purgeStates(before: Date) {
    await this.prisma.stravaAuthState.deleteMany({ where: { expiresAt: { lt: before } } });
  }

  // --- Liaison ---------------------------------------------------------------

  findConnection(playerId: string): Promise<ConnectionRecord | null> {
    return this.prisma.stravaConnection.findUnique({ where: { playerId } });
  }

  findByAthlete(athleteId: bigint): Promise<ConnectionRecord | null> {
    return this.prisma.stravaConnection.findUnique({ where: { athleteId } });
  }

  /**
   * Relie (ou relie de nouveau) le compte Strava au joueur. Un compte Strava
   * déjà relié à un autre joueur est refusé : ses sorties ne rapportent qu'une fois.
   */
  async link(data: {
    playerId: string;
    athleteId: bigint;
    athleteName: string | null;
    scope: string;
    accessToken: string;
    refreshToken: string;
    expiresAt: Date;
  }): Promise<void> {
    const owner = await this.findByAthlete(data.athleteId);
    if (owner && owner.playerId !== data.playerId) throw new AthleteAlreadyLinkedError();
    const { playerId, ...fields } = data;
    try {
      await this.prisma.stravaConnection.upsert({
        where: { playerId },
        create: data,
        update: { ...fields, connectedAt: new Date(), lastSyncAt: null },
      });
    } catch (error) {
      // Deux joueurs reliant le même compte au même instant : l'index unique tranche.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AthleteAlreadyLinkedError();
      }
      throw error;
    }
  }

  async saveTokens(
    playerId: string,
    tokens: { accessToken: string; refreshToken: string; expiresAt: Date },
  ) {
    await this.prisma.stravaConnection.updateMany({ where: { playerId }, data: tokens });
  }

  async touchSync(playerId: string, now: Date) {
    await this.prisma.stravaConnection.updateMany({
      where: { playerId },
      data: { lastSyncAt: now },
    });
  }

  /** Délie le compte et oublie les imports qui n'ont pas encore eu lieu. */
  async unlink(playerId: string) {
    await this.prisma.$transaction([
      this.prisma.stravaConnection.deleteMany({ where: { playerId } }),
      this.prisma.stravaImport.deleteMany({ where: { playerId, status: 'pending' } }),
    ]);
  }

  // --- File d'import ---------------------------------------------------------

  /** Met en file ; une activité déjà vue pour ce joueur ne l'est pas deux fois. */
  async enqueue(playerId: string, stravaActivityIds: readonly bigint[]): Promise<number> {
    if (stravaActivityIds.length === 0) return 0;
    const { count } = await this.prisma.stravaImport.createMany({
      data: stravaActivityIds.map((stravaActivityId) => ({ playerId, stravaActivityId })),
      skipDuplicates: true,
    });
    return count;
  }

  countPending(playerId: string): Promise<number> {
    return this.prisma.stravaImport.count({
      where: { playerId, status: { in: ['pending', 'importing'] } },
    });
  }

  /**
   * Réserve un lot à importer (`SKIP LOCKED` : sûr avec plusieurs instances).
   * Une réservation plus ancienne que `staleBefore` est reprise.
   */
  claim(now: Date, staleBefore: Date, limit: number): Promise<ClaimedImport[]> {
    return this.prisma.$queryRaw<ClaimedImport[]>`
      UPDATE strava_imports
      SET status = 'importing', claimed_at = ${now}, attempts = attempts + 1, updated_at = ${now}
      WHERE id IN (
        SELECT id FROM strava_imports
        WHERE (status = 'pending' AND (not_before IS NULL OR not_before <= ${now}))
           OR (status = 'importing' AND claimed_at < ${staleBefore})
        ORDER BY created_at
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING id, player_id AS "playerId", strava_activity_id AS "stravaActivityId", attempts`;
  }

  async finish(
    id: string,
    status: StravaImportStatus,
    fields: { activityId?: string; reason?: string; notBefore?: Date } = {},
  ) {
    await this.prisma.stravaImport.update({
      where: { id },
      data: {
        status,
        claimedAt: null,
        activityId: fields.activityId ?? null,
        reason: fields.reason?.slice(0, 200) ?? null,
        notBefore: fields.notBefore ?? null,
      },
    });
  }
}
