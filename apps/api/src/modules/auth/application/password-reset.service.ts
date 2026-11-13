import { Inject, Injectable } from '@nestjs/common';
import { AuthErrorCode, type PasswordResetConfirm } from '@runmon/contracts';
import { AppError } from '../../../common/errors/app-error.js';
import { Mailer } from '../../../common/mail/mailer.js';
import { ENV, type Env } from '../../../config/env.js';
import { addMinutes, generateSecretToken, hashSecretToken } from '../domain/secret-token.js';
import { AuthRepository } from '../infrastructure/auth.repository.js';
import { PasswordHasher } from '../infrastructure/password-hasher.js';

export const RESET_TOKEN_TTL_MINUTES = 60;

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly hasher: PasswordHasher,
    private readonly mailer: Mailer,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /**
   * Envoie un lien de réinitialisation si le compte existe. Ne signale jamais
   * à l'appelant si l'adresse est connue.
   */
  async request(email: string): Promise<void> {
    const user = await this.repository.findUserByEmail(email);
    if (!user) return;

    const now = new Date();
    const token = generateSecretToken();
    await this.repository.replacePasswordResetToken(
      user.id,
      { tokenHash: hashSecretToken(token), expiresAt: addMinutes(now, RESET_TOKEN_TTL_MINUTES) },
      now,
    );

    const link = new URL('/reset-password', this.env.WEB_APP_URL);
    link.searchParams.set('token', token);
    await this.mailer.send({
      to: user.email,
      subject: 'Réinitialisation de votre mot de passe',
      text:
        `Bonjour ${user.displayName},\n\n` +
        `Pour choisir un nouveau mot de passe, ouvrez ce lien (valable ${RESET_TOKEN_TTL_MINUTES} minutes) :\n` +
        `${link.toString()}\n\n` +
        `Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.`,
    });
  }

  async confirm(input: PasswordResetConfirm): Promise<void> {
    const passwordHash = await this.hasher.hash(input.newPassword);
    const done = await this.repository.resetPassword(
      hashSecretToken(input.token),
      passwordHash,
      new Date(),
    );
    if (!done) {
      throw new AppError(
        AuthErrorCode.InvalidResetToken,
        400,
        'Ce lien de réinitialisation est invalide ou expiré.',
      );
    }
  }
}
