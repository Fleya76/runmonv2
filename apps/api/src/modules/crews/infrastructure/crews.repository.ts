import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { Prisma } from '../../../generated/prisma/client.js';

type Db = PrismaService | Prisma.TransactionClient;

const crewInclude = {
  members: {
    orderBy: { joinedAt: 'asc' },
    include: {
      player: {
        select: {
          user: {
            select: {
              displayName: true,
              // Au plus une (index unique `creatures_one_active_per_owner`) : pas de N+1.
              creatures: { where: { isActive: true }, select: { speciesId: true, level: true } },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.CrewInclude;

export type CrewRecord = Prisma.CrewGetPayload<{ include: typeof crewInclude }>;

export class CrewNameTakenError extends Error {}
/** Code d'invitation déjà tiré par une autre équipe : en tirer un autre. */
export class CrewInviteCodeTakenError extends Error {}

/** Ce que chaque membre a fait depuis le début de la semaine, pour le raid. */
export interface MemberWeek {
  distanceM: number;
  wins: number;
}

/** Équipes, appartenances, et activité de la semaine dont dépend le raid. */
@Injectable()
export class CrewsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Sérialise les entrées et sorties d'une équipe (limite de membres, passation). */
  async lockCrew(tx: Prisma.TransactionClient, crewId: string): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`runmon:crew:${crewId}`}))`;
  }

  async create(
    tx: Prisma.TransactionClient,
    ownerId: string,
    data: { name: string; tag: string; inviteCode: string },
  ) {
    try {
      // Un nom déjà pris fait échouer toute la transaction : c'est voulu, rien n'est créé.
      const crew = await tx.crew.create({
        data: { ...data, members: { create: { playerId: ownerId, role: 'owner' } } },
      });
      return crew.id;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        // Deux contraintes uniques : le code d'invitation, ou le nom.
        const detail = `${error.message} ${JSON.stringify(error.meta ?? {})}`;
        if (detail.includes('invite_code')) throw new CrewInviteCodeTakenError();
        throw new CrewNameTakenError();
      }
      // Index fonctionnel `lower(name)` : Prisma remonte une erreur brute.
      if (error instanceof Error && error.message.includes('crews_name_lower_key')) {
        throw new CrewNameTakenError();
      }
      throw error;
    }
  }

  findById(crewId: string, db: Db = this.prisma): Promise<CrewRecord | null> {
    return db.crew.findUnique({ where: { id: crewId }, include: crewInclude });
  }

  async findByMember(playerId: string, db: Db = this.prisma): Promise<CrewRecord | null> {
    const membership = await db.crewMember.findUnique({ where: { playerId } });
    return membership ? this.findById(membership.crewId, db) : null;
  }

  membership(playerId: string, db: Db = this.prisma) {
    return db.crewMember.findUnique({ where: { playerId } });
  }

  addMember(tx: Prisma.TransactionClient, crewId: string, playerId: string) {
    return tx.crewMember.create({ data: { crewId, playerId } });
  }

  async removeMember(tx: Prisma.TransactionClient, playerId: string) {
    await tx.crewMember.deleteMany({ where: { playerId } });
  }

  /** Note l'exclusion ; une exclusion répétée repart de `now`. */
  async recordExclusion(
    tx: Prisma.TransactionClient,
    crewId: string,
    playerId: string,
    now: Date,
  ): Promise<void> {
    await tx.crewExclusion.upsert({
      where: { crewId_playerId: { crewId, playerId } },
      create: { crewId, playerId, excludedAt: now },
      update: { excludedAt: now },
    });
  }

  async excludedSince(
    tx: Prisma.TransactionClient,
    crewId: string,
    playerId: string,
    since: Date,
  ): Promise<boolean> {
    return (
      (await tx.crewExclusion.count({
        where: { crewId, playerId, excludedAt: { gt: since } },
      })) > 0
    );
  }

  async promote(tx: Prisma.TransactionClient, crewId: string, playerId: string) {
    await tx.crewMember.update({
      where: { crewId_playerId: { crewId, playerId } },
      data: { role: 'owner' },
    });
  }

  async deleteCrew(tx: Prisma.TransactionClient, crewId: string) {
    await tx.crew.deleteMany({ where: { id: crewId } });
  }

  /** Équipes dont le nom contient `search` ou dont le sigle vaut `search`, ou les plus fournies, 30 au plus. */
  async list(search: string | undefined) {
    const crews = await this.prisma.crew.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              // Le sigle est stocké en majuscules : un club le communique à ses membres.
              { tag: search.toUpperCase() },
            ],
          }
        : {},
      include: { _count: { select: { members: true } } },
      orderBy: [{ members: { _count: 'desc' } }, { id: 'asc' }],
      take: 30,
    });
    return crews.map((crew) => ({
      id: crew.id,
      name: crew.name,
      tag: crew.tag,
      memberCount: crew._count.members,
    }));
  }

  /** L'équipe d'un code d'invitation (déjà normalisé), ou `null`. */
  async findByInviteCode(inviteCode: string) {
    const crew = await this.prisma.crew.findUnique({
      where: { inviteCode },
      include: { _count: { select: { members: true } } },
    });
    return crew
      ? { id: crew.id, name: crew.name, tag: crew.tag, memberCount: crew._count.members }
      : null;
  }

  /**
   * Joueurs de la même équipe que `playerId`, lui compris ; vide s'il n'a pas
   * d'équipe. Sert à la carte : pas de siège ni d'assaut entre alliés.
   */
  async crewmateIds(playerId: string, db: Db = this.prisma): Promise<string[]> {
    const membership = await db.crewMember.findUnique({ where: { playerId } });
    if (!membership) return [];
    const members = await db.crewMember.findMany({
      where: { crewId: membership.crewId },
      select: { playerId: true },
    });
    return members.map((member) => member.playerId);
  }

  /** Sigle de l'équipe de chaque joueur de `playerIds` qui en a une. */
  async tagsOf(playerIds: readonly string[]): Promise<Map<string, string>> {
    if (playerIds.length === 0) return new Map();
    const rows = await this.prisma.crewMember.findMany({
      where: { playerId: { in: [...playerIds] } },
      select: { playerId: true, crew: { select: { tag: true } } },
    });
    return new Map(rows.map((row) => [row.playerId, row.crew.tag]));
  }

  /**
   * Activité de chaque membre entre `since` et `until` (une sortie datée dans le futur
   * par le client ne compte pas) : distance des sorties acceptées,
   * duels et assauts gagnés. Lecture seule des autres tables, comme les missions :
   * le raid se calcule, il ne se compte pas.
   */
  async weekOf(
    playerIds: readonly string[],
    since: Date,
    until: Date,
    db: Db = this.prisma,
  ): Promise<Map<string, MemberWeek>> {
    const ids = [...playerIds];
    const [runs, duels, assaults] = await Promise.all([
      db.activity.groupBy({
        by: ['ownerId'],
        where: {
          ownerId: { in: ids },
          status: 'accepted',
          startedAt: { gte: since, lt: until },
        },
        _sum: { distanceM: true },
      }),
      db.duel.groupBy({
        by: ['attackerId'],
        // Classés seulement : les duels hors quota et les défis amicaux sont illimités.
        where: { attackerId: { in: ids }, ranked: true, result: 'won', resolvedAt: { gte: since } },
        _count: { _all: true },
      }),
      db.assault.groupBy({
        by: ['attackerId'],
        where: { attackerId: { in: ids }, result: 'won', resolvedAt: { gte: since } },
        _count: { _all: true },
      }),
    ]);
    const weeks = new Map<string, MemberWeek>(ids.map((id) => [id, { distanceM: 0, wins: 0 }]));
    for (const row of runs) {
      const week = weeks.get(row.ownerId);
      if (week) week.distanceM = row._sum.distanceM ?? 0;
    }
    for (const row of [...duels, ...assaults]) {
      const week = weeks.get(row.attackerId);
      if (week) week.wins += row._count._all;
    }
    return weeks;
  }
}
