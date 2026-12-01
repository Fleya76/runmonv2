import { z } from 'zod';
import { elementTypeSchema, essencesSchema } from '../creatures/schemas.js';

export const ShopErrorCode = {
  /** Solde de Foulées insuffisant pour l'achat (409). */
  NotEnoughFoulees: 'SHOP_NOT_ENOUGH_FOULEES',
} as const;

/** Achat d'Essences avec des Foulées gagnées en jouant (jamais avec de l'argent). */
export const buyEssencesRequestSchema = z
  .object({
    /**
     * Identifiant généré par l'application pour cet achat : renvoyé après un échec
     * réseau, il n'est débité qu'une fois.
     */
    clientId: z.uuid(),
    type: elementTypeSchema,
    amount: z.number().int().min(1).max(200),
  })
  .meta({ id: 'BuyEssencesRequest' });

export const buyEssencesResponseSchema = z
  .object({
    /** Foulées restantes après l'achat. */
    foulees: z.number().int().min(0),
    /** Toutes les Essences du joueur après l'achat. */
    essences: essencesSchema,
    /** Prix payé, en Foulées. */
    cost: z.number().int().min(0),
  })
  .meta({ id: 'BuyEssencesResponse' });

export const shopSchema = z
  .object({
    /** Prix d'une Essence, en Foulées. */
    essencePrice: z.number().int().positive(),
    foulees: z.number().int().min(0),
  })
  .meta({ id: 'Shop' });

export type BuyEssencesRequest = z.input<typeof buyEssencesRequestSchema>;
export type BuyEssencesResponse = z.infer<typeof buyEssencesResponseSchema>;
export type Shop = z.infer<typeof shopSchema>;
