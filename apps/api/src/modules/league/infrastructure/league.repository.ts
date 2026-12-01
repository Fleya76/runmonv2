import { Injectable } from '@nestjs/common';
import { RULES, seasonIndex } from '@runmon/game-core';
import { PrismaService } from '../../../common/database/prisma.service.js';
import type { AiProfile, DuelResult, Prisma } from '../../../generated/prisma/client.js';
import type { RevengeFacts } from '../domain/revenge.js';

type Db = PrismaService | Prisma.TransactionClient;

/** Nom et créature active (au plus une : index unique) de chaque joueur du duel. */
const duelPlayer = {
  select: {
    displayName: true,
    creatures: { where: { isActive: true }, select: { speciesId: true, level: true } },
  },
} satisfies Prisma.UserDefaultArgs;

const duelInclude = {
  attacker: duelPlayer,
  defender: duelPlayer,
  battle: { select: { id: true, status: true } },
  revenge: { select: { id: true } },
} satisfies Prisma.DuelInclude;

export type DuelRecord = Prisma.DuelGetPayload<{ include: typeof duelInclude }>;

export function revengeFacts(duel: DuelRecord): RevengeFacts {
  return {
    defenderId: duel.defenderId,
    ranked: duel.ranked,
    result: duel.result,
    resolvedAt: duel.resolvedAt,
    revengeOfId: duel.revengeOfId,
    revengeTaken: duel.revenge !== null,
  };
}

/** Nombre de duels récents listés. */
const RECENT_DUELS = 30;

/** Classements de ligue et duels. */
@Injectable()
export class LeagueRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Profil du joueur, créé au premier accès, et remis à plat si une nouvelle saison
   * a commencé depuis sa dernière lecture (ADR 0020) : pas de tâche planifiée.
   */
  async ensureProfile(playerId: string, db: Db = this.prisma, now = new Date()) {
    await db.leagueProfile.upsert({ where: { playerId }, create: { playerId }, update: {} });
    const season = seasonIndex(now.getTime());
    const start = RULES.league.startRating;
    // Une seule instruction, conditionnée à la saison : sans effet si elle est déjà à jour.
    await db.$executeRaw`
      UPDATE league_profiles
      SET last_season = season,
          last_season_rating = rating,
          rating = GREATEST(
            0,
            round(${start}::numeric + (rating - ${start}::numeric) * ${RULES.season.ratingKept}::numeric)
          )::int,
          wins = 0,
          losses = 0,
          season = ${season}::int,
          updated_at = now()
      WHERE player_id = ${playerId}::uuid AND season < ${season}::int`;
    return db.leagueProfile.findUniqueOrThrow({ where: { playerId } });
  }

  updateDefense(
    tx: Prisma.TransactionClient,
    playerId: string,
    data: { defenseCreatureIds: string[]; aiProfile: AiProfile },
  ) {
    return tx.leagueProfile.upsert({
      where: { playerId },
      create: { playerId, ...data },
      update: data,
    });
  }

  /**
   * Duels classés lancés par le joueur depuis `since` (quota quotidien). Les défis
   * amicaux et les duels hors quota n'entament pas le quota.
   */
  countAttacksSince(attackerId: string, since: Date, db: Db = this.prisma): Promise<number> {
    // Une revanche n'entame pas le quota du jour (ADR 0024).
    return db.duel.count({
      where: { attackerId, ranked: true, revengeOfId: null, createdAt: { gte: since } },
    });
  }

  /**
   * Adversaire d'un duel : un autre joueur qui a une équipe. On préfère ceux que
   * l'attaquant a le moins affrontés aujourd'hui (les duels arrangés rapportent
   * moins), puis les classements proches, par tranches de 100 points ; le hasard
   * départage. `null` s'il n'y a personne.
   */
  async pickOpponent(
    tx: Prisma.TransactionClient,
    attackerId: string,
    rating: number,
    since: Date,
  ): Promise<{ playerId: string; rating: number } | null> {
    const start = RULES.league.startRating;
    const rows = await tx.$queryRaw<{ player_id: string; rating: number }[]>`
      SELECT p.user_id AS player_id, COALESCE(l.rating, ${start})::int AS rating
      FROM players p
      LEFT JOIN league_profiles l ON l.player_id = p.user_id
      WHERE p.user_id <> ${attackerId}::uuid
        AND EXISTS (
          SELECT 1 FROM creatures c WHERE c.owner_id = p.user_id AND c.location = 'team'
        )
      ORDER BY
        (
          SELECT count(*) FROM duels d
          WHERE d.attacker_id = ${attackerId}::uuid
            AND d.defender_id = p.user_id
            AND d.created_at >= ${since}
        ) ASC,
        floor(abs(COALESCE(l.rating, ${start}) - ${rating}) / 100.0) ASC,
        random()
      LIMIT 1`;
    const row = rows[0];
    return row ? { playerId: row.player_id, rating: row.rating } : null;
  }

  createDuel(
    tx: Prisma.TransactionClient,
    data: {
      attackerId: string;
      defenderId: string;
      ranked: boolean;
      attackerRating: number;
      defenderRating: number;
      revengeOfId?: string | null;
    },
  ) {
    return tx.duel.create({ data });
  }

  findDuelById(tx: Prisma.TransactionClient, id: string) {
    return tx.duel.findUnique({ where: { id }, include: duelInclude });
  }

  /** Duel de l'attaquant dont le combat n'est pas terminé, s'il y en a un. */
  findOpenDuel(attackerId: string, db: Db = this.prisma) {
    return db.duel.findFirst({
      where: { attackerId, result: null },
      orderBy: { id: 'desc' },
      include: duelInclude,
    });
  }

  /** Règle un duel encore ouvert ; `false` s'il l'était déjà. */
  async resolveDuel(
    tx: Prisma.TransactionClient,
    id: string,
    result: DuelResult,
    ratingDelta: number,
    now: Date,
  ): Promise<boolean> {
    const { count } = await tx.duel.updateMany({
      where: { id, result: null },
      data: { result, ratingDelta, resolvedAt: now },
    });
    return count === 1;
  }

  /**
   * Applique l'issue au classement d'un joueur. Incréments atomiques : la ligne du
   * défenseur est modifiée sans tenir son verrou de joueur.
   */
  async applyResult(
    tx: Prisma.TransactionClient,
    playerId: string,
    ratingDelta: number,
    won: boolean,
  ) {
    await this.ensureProfile(playerId, tx);
    // `GREATEST` : le classement ne descend jamais sous zéro (CHECK).
    await tx.$executeRaw`
      UPDATE league_profiles
      SET rating = GREATEST(0, rating + ${ratingDelta}),
          wins = wins + ${won ? 1 : 0},
          losses = losses + ${won ? 0 : 1},
          updated_at = now()
      WHERE player_id = ${playerId}::uuid`;
  }

  listDuels(playerId: string): Promise<DuelRecord[]> {
    return this.prisma.duel.findMany({
      where: { OR: [{ attackerId: playerId }, { defenderId: playerId }] },
      orderBy: { id: 'desc' },
      take: RECENT_DUELS,
      include: duelInclude,
    });
  }
}
