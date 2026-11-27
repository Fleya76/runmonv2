import { z } from 'zod';

export const StepsErrorCode = {
  /** Synchronisation refusée : le joueur n'a pas activé les pas (409). */
  Disabled: 'STEPS_DISABLED',
} as const;

const HOUR_MS = 3600 * 1000;
/** Deux jours d'heures : aujourd'hui et la veille (ADR 0028). */
const MAX_HOURS = 48;

/** Pas comptés par le téléphone pendant une heure, hors saisies manuelles. */
export const stepHourSchema = z
  .object({
    /** Début de l'heure, pile à l'heure (UTC). */
    hourStart: z.iso
      .datetime({ offset: true })
      .refine((value) => new Date(value).getTime() % HOUR_MS === 0, {
        message: 'L’heure doit commencer pile (minutes, secondes et millisecondes à 0).',
      }),
    /** Au-delà de 12 000, le serveur ramène l'heure à 12 000. */
    count: z.number().int().min(0).max(1_000_000),
  })
  .meta({ id: 'StepHour' });

export const stepsTodaySchema = z.object({
  /** Pas éligibles du jour UTC : heures sans sortie, chacune plafonnée. */
  steps: z.number().int().min(0),
  /** XP accordée aujourd'hui au titre des pas, et son sous-plafond. */
  xp: z.number().int().min(0),
  xpCap: z.number().int(),
});

export const stepsStatusSchema = z
  .object({
    enabled: z.boolean(),
    enabledAt: z.iso.datetime().nullable(),
    /** Pas pour 1 XP. */
    stepsPerXp: z.number().int(),
    today: stepsTodaySchema,
  })
  .meta({ id: 'StepsStatus' });

export const updateStepsSettingsRequestSchema = z
  .object({ enabled: z.boolean() })
  .meta({ id: 'UpdateStepsSettingsRequest' });

export const stepsSyncRequestSchema = z
  .object({
    /**
     * Heures du jour UTC et de la veille ; les autres sont ignorées sans erreur.
     * Une heure déjà reçue garde la plus grande des deux valeurs.
     */
    hours: z.array(stepHourSchema).min(1).max(MAX_HOURS),
  })
  .meta({ id: 'StepsSyncRequest' });

export const stepsSyncResponseSchema = z
  .object({
    /** XP accordée à la créature active par cette synchronisation. */
    xpGranted: z.number().int().min(0),
    status: stepsStatusSchema,
  })
  .meta({ id: 'StepsSyncResponse' });

export type StepHour = z.infer<typeof stepHourSchema>;
export type StepsStatus = z.infer<typeof stepsStatusSchema>;
export type UpdateStepsSettingsRequest = z.infer<typeof updateStepsSettingsRequestSchema>;
export type StepsSyncRequest = z.infer<typeof stepsSyncRequestSchema>;
export type StepsSyncResponse = z.infer<typeof stepsSyncResponseSchema>;
