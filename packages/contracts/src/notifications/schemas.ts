import { z } from 'zod';

/** Jeton de notification push délivré par Expo (`ExponentPushToken[…]`). */
export const pushTokenSchema = z
  .string()
  .max(200)
  .regex(/^Expo(nent)?PushToken\[[^\]]+\]$/, 'Jeton de notification Expo attendu.');

export const registerPushDeviceRequestSchema = z
  .object({
    token: pushTokenSchema,
    platform: z.enum(['ios', 'android']),
  })
  .meta({ id: 'RegisterPushDeviceRequest' });

export const pushDeviceParamsSchema = z.object({ token: pushTokenSchema });

/**
 * Données jointes à une notification push : l'écran à ouvrir au toucher
 * (chemin Expo Router, par exemple `/battle/<id>`).
 */
export const pushDataSchema = z
  .object({
    url: z.string().startsWith('/').optional(),
    kind: z.string().optional(),
  })
  .meta({ id: 'PushData' });

/** Catégories de notifications que le joueur peut couper (ADR 0033). */
export const NOTIFICATION_CATEGORIES = [
  'battles',
  'territory',
  'crew',
  'imports',
  'reminders',
] as const;
export const notificationCategorySchema = z
  .enum(NOTIFICATION_CATEGORIES)
  .meta({ id: 'NotificationCategory' });

/**
 * Notifications reçues par catégorie : `battles` (duels, défis), `territory` (zones,
 * sièges, garnison), `crew` (équipe), `imports` (sorties Strava importées), `reminders`
 * (série en danger, créature reposée). Tout est activé par défaut.
 */
export const notificationSettingsSchema = z
  .object({
    battles: z.boolean(),
    territory: z.boolean(),
    crew: z.boolean(),
    imports: z.boolean(),
    reminders: z.boolean(),
  })
  .meta({ id: 'NotificationSettings' });

export type NotificationCategory = z.infer<typeof notificationCategorySchema>;
export type NotificationSettings = z.infer<typeof notificationSettingsSchema>;
export type RegisterPushDeviceRequest = z.infer<typeof registerPushDeviceRequestSchema>;
export type PushData = z.infer<typeof pushDataSchema>;
