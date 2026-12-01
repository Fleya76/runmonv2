import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { Prisma, PushPlatform } from '../../../generated/prisma/client.js';
import type { Notice } from '../domain/notices.js';

type Db = PrismaService | Prisma.TransactionClient;

export interface ClaimedNotification {
  id: string;
  playerId: string;
  kind: string;
  title: string;
  body: string;
  url: string | null;
  attempts: number;
}

export interface DeviceRecord {
  playerId: string;
  token: string;
}

@Injectable()
export class NotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Enregistre l'appareil pour ce joueur ; un jeton connu change de propriétaire. */
  async upsertDevice(playerId: string, token: string, platform: PushPlatform): Promise<void> {
    await this.prisma.pushDevice.upsert({
      where: { token },
      create: { playerId, token, platform },
      update: { playerId, platform },
    });
  }

  /** Retire l'appareil s'il est à ce joueur : on ne touche pas aux jetons des autres. */
  async removeDevice(playerId: string, token: string): Promise<void> {
    await this.prisma.pushDevice.deleteMany({ where: { playerId, token } });
  }

  async removeTokens(tokens: readonly string[]): Promise<void> {
    if (tokens.length === 0) return;
    await this.prisma.pushDevice.deleteMany({ where: { token: { in: [...tokens] } } });
  }

  /** Catégories coupées par le joueur (ADR 0033) ; `null` si le joueur n'existe pas. */
  async muted(playerId: string, db: Db = this.prisma): Promise<string[] | null> {
    const player = await db.player.findUnique({
      where: { userId: playerId },
      select: { pushMuted: true },
    });
    return player ? player.pushMuted : null;
  }

  /** `false` si le joueur n'existe pas (starter pas encore choisi). */
  async setMuted(playerId: string, muted: readonly string[]): Promise<boolean> {
    const { count } = await this.prisma.player.updateMany({
      where: { userId: playerId },
      data: { pushMuted: [...muted] },
    });
    return count === 1;
  }

  async hasDevice(tx: Prisma.TransactionClient, playerId: string): Promise<boolean> {
    return (await tx.pushDevice.count({ where: { playerId } })) > 0;
  }

  async devicesOf(playerIds: readonly string[]): Promise<DeviceRecord[]> {
    if (playerIds.length === 0) return [];
    return this.prisma.pushDevice.findMany({
      where: { playerId: { in: [...playerIds] } },
      select: { playerId: true, token: true },
    });
  }

  async sentSince(
    tx: Prisma.TransactionClient,
    playerId: string,
    kind: string,
    since: Date,
  ): Promise<boolean> {
    return (
      (await tx.pushNotification.count({ where: { playerId, kind, createdAt: { gte: since } } })) >
      0
    );
  }

  /** Met en file ; une clé déjà vue ne fait rien (`ON CONFLICT DO NOTHING`). */
  async enqueue(
    tx: Prisma.TransactionClient,
    playerId: string,
    notice: Notice,
    now: Date,
  ): Promise<void> {
    await tx.pushNotification.createMany({
      data: [
        {
          playerId,
          kind: notice.kind,
          dedupeKey: notice.dedupeKey,
          title: notice.title,
          body: notice.body,
          url: notice.url,
          createdAt: now,
        },
      ],
      skipDuplicates: true,
    });
  }

  /**
   * Réserve un lot à envoyer : en attente, ou réservées par un envoi qui n'a pas
   * abouti avant `staleBefore` (processus arrêté en route). `SKIP LOCKED` : deux
   * instances de l'API ne prennent jamais la même notification.
   */
  async claim(
    now: Date,
    staleBefore: Date,
    limit: number,
    /** Genres laissés en file pour ce tour (heures calmes, ADR 0035). */
    heldKinds: readonly string[] = [],
  ): Promise<ClaimedNotification[]> {
    return this.prisma.$queryRaw<ClaimedNotification[]>`
      UPDATE push_notifications
      SET status = 'sending', claimed_at = ${now}, attempts = attempts + 1
      WHERE id IN (
        SELECT id FROM push_notifications
        WHERE (status = 'pending' OR (status = 'sending' AND claimed_at < ${staleBefore}))
          AND NOT (kind = ANY(${[...heldKinds]}::text[]))
        ORDER BY created_at
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING id, player_id AS "playerId", kind, title, body, url, attempts`;
  }

  async finish(
    ids: readonly string[],
    status: 'sent' | 'skipped' | 'failed' | 'pending',
    now: Date,
    lastError: string | null = null,
  ): Promise<void> {
    if (ids.length === 0) return;
    await this.prisma.pushNotification.updateMany({
      where: { id: { in: [...ids] }, status: 'sending' },
      data: {
        status,
        claimedAt: null,
        ...(status === 'sent' ? { sentAt: now } : {}),
        ...(lastError ? { lastError: lastError.slice(0, 500) } : {}),
      },
    });
  }

  /** Remet en file des notifications réservées, sans compter de tentative : elles attendent. */
  async release(ids: readonly string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.prisma.pushNotification.updateMany({
      where: { id: { in: [...ids] }, status: 'sending' },
      data: { status: 'pending', claimedAt: null, attempts: { decrement: 1 } },
    });
  }

  /** Notifications de ces genres envoyées à chaque joueur depuis `since`. */
  async sentSinceByPlayer(
    playerIds: readonly string[],
    kinds: readonly string[],
    since: Date,
  ): Promise<Map<string, number>> {
    if (playerIds.length === 0) return new Map();
    const rows = await this.prisma.pushNotification.groupBy({
      by: ['playerId'],
      where: {
        playerId: { in: [...playerIds] },
        kind: { in: [...kinds] },
        status: 'sent',
        sentAt: { gte: since },
      },
      _count: { _all: true },
    });
    return new Map(rows.map((row) => [row.playerId, row._count._all]));
  }

  /** Les notifications traitées ne servent plus qu'au diagnostic : on les garde 30 jours. */
  async purge(before: Date): Promise<void> {
    await this.prisma.pushNotification.deleteMany({
      where: { status: { in: ['sent', 'skipped', 'failed'] }, createdAt: { lt: before } },
    });
  }
}
