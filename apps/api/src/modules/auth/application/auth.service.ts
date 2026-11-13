import { Inject, Injectable } from '@nestjs/common';
import { AuthErrorCode, type LoginRequest, type RegisterRequest } from '@runmon/contracts';
import { AppError } from '../../../common/errors/app-error.js';
import { ENV, type Env } from '../../../config/env.js';
import { addDays, generateSecretToken, hashSecretToken } from '../domain/secret-token.js';
import {
  AuthRepository,
  EmailAlreadyRegisteredError,
  type UserRecord,
} from '../infrastructure/auth.repository.js';
import { PasswordHasher } from '../infrastructure/password-hasher.js';

export interface IssuedSession {
  user: UserRecord;
  token: string;
  expiresAt: Date;
}

export interface AuthenticatedSession {
  user: UserRecord;
  sessionId: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly hasher: PasswordHasher,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async register(input: RegisterRequest, userAgent: string | null): Promise<IssuedSession> {
    const passwordHash = await this.hasher.hash(input.password);
    const { token, session } = this.newSession(userAgent);
    try {
      const user = await this.repository.createUserWithSession(
        { email: input.email, passwordHash, displayName: input.displayName },
        session,
      );
      return { user, token, expiresAt: session.expiresAt };
    } catch (error) {
      if (error instanceof EmailAlreadyRegisteredError) {
        throw AppError.conflict(
          AuthErrorCode.EmailAlreadyRegistered,
          'Un compte existe déjà avec cette adresse.',
        );
      }
      throw error;
    }
  }

  async login(input: LoginRequest, userAgent: string | null): Promise<IssuedSession> {
    const user = await this.repository.findUserByEmail(input.email);
    const valid = user
      ? await this.hasher.verify(user.passwordHash, input.password)
      : await this.hasher.verifyAgainstDummy(input.password);
    if (!user || !valid) {
      // Même réponse que le compte existe ou non.
      throw new AppError(AuthErrorCode.InvalidCredentials, 401, 'Identifiants invalides.');
    }

    const { token, session } = this.newSession(userAgent);
    await this.repository.createSession(user.id, session);
    return { user, token, expiresAt: session.expiresAt };
  }

  /** Session correspondant à un jeton présenté par le client, si elle est encore valide. */
  async authenticate(token: string): Promise<AuthenticatedSession | null> {
    const session = await this.repository.findActiveSession(hashSecretToken(token), new Date());
    return session ? { user: session.user, sessionId: session.id } : null;
  }

  async logout(sessionId: string): Promise<void> {
    await this.repository.revokeSession(sessionId, new Date());
  }

  private newSession(userAgent: string | null) {
    const token = generateSecretToken();
    return {
      token,
      session: {
        tokenHash: hashSecretToken(token),
        expiresAt: addDays(new Date(), this.env.SESSION_TTL_DAYS),
        userAgent: userAgent?.slice(0, 512) ?? null,
      },
    };
  }
}
