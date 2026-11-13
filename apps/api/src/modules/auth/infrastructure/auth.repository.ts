import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/database/prisma.service.js';
import { Prisma, type User } from '../../../generated/prisma/client.js';

export type UserRecord = User;

export interface NewSession {
  tokenHash: string;
  expiresAt: Date;
  userAgent: string | null;
}

export class EmailAlreadyRegisteredError extends Error {}

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Crée l'utilisateur et sa première session dans la même transaction. */
  async createUserWithSession(
    user: { email: string; passwordHash: string; displayName: string },
    session: NewSession,
  ): Promise<UserRecord> {
    try {
      return await this.prisma.user.create({
        data: { ...user, sessions: { create: session } },
      });
    } catch (error) {
      // L'unicité est garantie par la base, même en cas d'inscriptions simultanées.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new EmailAlreadyRegisteredError();
      }
      throw error;
    }
  }

  findUserByEmail(email: string): Promise<UserRecord | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async createSession(userId: string, session: NewSession): Promise<void> {
    await this.prisma.session.create({ data: { ...session, userId } });
  }

  async findActiveSession(
    tokenHash: string,
    now: Date,
  ): Promise<{ id: string; user: UserRecord } | null> {
    return this.prisma.session.findFirst({
      where: { tokenHash, revokedAt: null, expiresAt: { gt: now } },
      select: { id: true, user: true },
    });
  }

  async revokeSession(sessionId: string, now: Date): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: now },
    });
  }

  /** Invalide les jetons encore valides puis en crée un nouveau. */
  async replacePasswordResetToken(
    userId: string,
    token: { tokenHash: string; expiresAt: Date },
    now: Date,
  ): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: now },
      }),
      this.prisma.passwordResetToken.create({ data: { ...token, userId } }),
    ]);
  }

  /**
   * Consomme le jeton et change le mot de passe de façon atomique : si deux
   * requêtes utilisent le même jeton en même temps, une seule réussit.
   * Révoque aussi toutes les sessions ouvertes du compte.
   */
  async resetPassword(tokenHash: string, passwordHash: string, now: Date): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const token = await tx.passwordResetToken.findUnique({ where: { tokenHash } });
      if (!token || token.usedAt || token.expiresAt <= now) return false;

      const consumed = await tx.passwordResetToken.updateMany({
        where: { id: token.id, usedAt: null },
        data: { usedAt: now },
      });
      if (consumed.count !== 1) return false;

      await tx.user.update({ where: { id: token.userId }, data: { passwordHash } });
      await tx.session.updateMany({
        where: { userId: token.userId, revokedAt: null },
        data: { revokedAt: now },
      });
      return true;
    });
  }
}
