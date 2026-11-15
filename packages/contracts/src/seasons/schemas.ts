import { z } from 'zod';
import { leagueDivisionSchema } from '../league/schemas.js';

export const SeasonErrorCode = {
  /** La quête du légendaire n'est pas terminée. */
  LegendaryNotReady: 'SEASON_LEGENDARY_NOT_READY',
  LegendaryAlreadyClaimed: 'SEASON_LEGENDARY_ALREADY_CLAIMED',
  /** Pas de saison terminée à récompenser. */
  NoReward: 'SEASON_NO_REWARD',
} as const;

export const seasonSchema = z
  .object({
    /** Numéro de la saison en cours (8 semaines, du lundi UTC). */
    index: z.number().int(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    /** Quête du légendaire de la saison : 1 point par km couru, 2 par duel ou assaut gagné. */
    legendary: z.object({
      speciesId: z.string(),
      points: z.number().int(),
      target: z.number().int(),
      done: z.boolean(),
      claimed: z.boolean(),
    }),
    /** Saison précédente du joueur en ligue, s'il y a joué ; sa récompense reste à prendre. */
    lastSeason: z
      .object({
        index: z.number().int(),
        rating: z.number().int(),
        division: leagueDivisionSchema,
        foulees: z.number().int(),
        claimed: z.boolean(),
      })
      .nullable(),
  })
  .meta({ id: 'Season' });

export type Season = z.infer<typeof seasonSchema>;
