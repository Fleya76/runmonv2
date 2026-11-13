import { z } from 'zod';

export const AuthErrorCode = {
  InvalidCredentials: 'INVALID_CREDENTIALS',
  EmailAlreadyRegistered: 'EMAIL_ALREADY_REGISTERED',
  InvalidResetToken: 'INVALID_RESET_TOKEN',
} as const;

export const SESSION_COOKIE_NAME = 'runmon_session';

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

/** Adresse normalisée (espaces retirés, minuscules) : l'unicité est garantie en base. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Au moins ${PASSWORD_MIN_LENGTH} caractères.`)
  .max(PASSWORD_MAX_LENGTH, `Au plus ${PASSWORD_MAX_LENGTH} caractères.`);

export const displayNameSchema = z.string().trim().min(1).max(80);

/**
 * Le web reçoit un cookie httpOnly (le jeton n'est jamais lisible en JS).
 * Le mobile demande `token` et le range dans le stockage sécurisé du téléphone.
 */
export const sessionTransportSchema = z.enum(['cookie', 'token']).default('cookie');

export const registerRequestSchema = z
  .object({
    email: emailSchema,
    password: newPasswordSchema,
    displayName: displayNameSchema,
    transport: sessionTransportSchema,
  })
  .meta({ id: 'RegisterRequest' });

export const loginRequestSchema = z
  .object({
    email: emailSchema,
    // Pas de règle de longueur minimale ici : un mot de passe trop court est
    // simplement incorrect, sans révéler la politique appliquée au compte.
    password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
    transport: sessionTransportSchema,
  })
  .meta({ id: 'LoginRequest' });

export const userSchema = z
  .object({
    id: z.uuid(),
    email: z.string(),
    displayName: z.string(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'User' });

export const sessionTokenSchema = z
  .object({
    token: z.string(),
    expiresAt: z.iso.datetime(),
  })
  .meta({ id: 'SessionToken' });

export const authResponseSchema = z
  .object({
    user: userSchema,
    /** Présent uniquement avec `transport: "token"`. */
    session: sessionTokenSchema.optional(),
  })
  .meta({ id: 'AuthResponse' });

export const meResponseSchema = z.object({ user: userSchema }).meta({ id: 'MeResponse' });

export const passwordResetRequestSchema = z
  .object({ email: emailSchema })
  .meta({ id: 'PasswordResetRequest' });

export const passwordResetConfirmSchema = z
  .object({
    token: z.string().min(1).max(200),
    newPassword: newPasswordSchema,
  })
  .meta({ id: 'PasswordResetConfirm' });

export type RegisterRequest = z.output<typeof registerRequestSchema>;
export type RegisterInput = z.input<typeof registerRequestSchema>;
export type LoginRequest = z.output<typeof loginRequestSchema>;
export type LoginInput = z.input<typeof loginRequestSchema>;
export type User = z.infer<typeof userSchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;
export type MeResponse = z.infer<typeof meResponseSchema>;
export type PasswordResetRequest = z.infer<typeof passwordResetRequestSchema>;
export type PasswordResetConfirm = z.infer<typeof passwordResetConfirmSchema>;
