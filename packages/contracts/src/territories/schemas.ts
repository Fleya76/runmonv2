import { AI_PROFILES } from '@runmon/game-core';
import { z } from 'zod';

export const TerritoryErrorCode = {
  ZoneNotFound: 'ZONE_NOT_FOUND',
  SiegeNotFound: 'SIEGE_NOT_FOUND',
  /** Zone de carte demandée trop grande : zoomer. */
  AreaTooLarge: 'TERRITORY_AREA_TOO_LARGE',
  /** Zone sous bouclier : ni siège ni assaut pour l'instant. */
  ZoneShielded: 'ZONE_SHIELDED',
  /** Zone sans défenseur : elle se prend en la traversant, pas par un assaut. */
  ZoneUndefended: 'ZONE_UNDEFENDED',
  /** Garnison déjà à zéro : il ne reste qu'à traverser la zone en courant. */
  GarrisonDown: 'ZONE_GARRISON_DOWN',
  /** Quota quotidien d'assauts à distance atteint. */
  AssaultQuotaReached: 'ASSAULT_QUOTA_REACHED',
  /** Un seul assaut par zone et par jour. */
  AssaultAlreadyDone: 'ASSAULT_ALREADY_DONE',
} as const;

/** Côté d'un degré de la zone de carte demandée, au plus (environ 20 km). */
export const TERRITORY_MAX_SPAN_DEG = 0.2;
export const TERRITORY_MAX_CELLS = 3_000;

export const aiProfileSchema = z.enum(AI_PROFILES).meta({ id: 'AiProfile' });

export const latLonSchema = z
  .object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) })
  .meta({ id: 'LatLon' });

export const territoryCellSchema = z
  .object({
    /** Index H3 (résolution 9). */
    h3: z.string(),
    /** Contour de l'hexagone, prêt à dessiner. */
    boundary: z.array(latLonSchema),
    /**
     * `mine` ou `rival` : le propriétaire d'une cellule adverse n'est pas révélé,
     * une carte des cellules d'un joueur dessinant ses parcours habituels.
     */
    owner: z.enum(['mine', 'rival']),
    zoneId: z.uuid().nullable(),
    /** Zone protégée : pas de siège possible pour l'instant. */
    shielded: z.boolean(),
    /**
     * Cellule d'un membre de l'équipe du joueur : ni siège ni assaut entre alliés.
     * `owner` reste `rival` pour les versions de l'app qui ne connaissent pas les équipes.
     */
    ally: z.boolean(),
    /** Sigle de l'équipe du propriétaire, s'il en a une. Le joueur lui-même reste anonyme. */
    crewTag: z.string().nullable(),
    /** La zone a un défenseur (sinon elle se prend sans combat). */
    defended: z.boolean(),
    /** Garnison actuelle de la zone, de 0 à 100 ; à 0, elle se prend en la traversant. */
    garrison: z.number().int().min(0),
  })
  .meta({ id: 'TerritoryCell' });

/** Zone de carte : bornes en degrés, côté limité à `TERRITORY_MAX_SPAN_DEG`. */
export const territoryCellsQuerySchema = z
  .object({
    minLat: z.coerce.number().min(-90).max(90),
    minLon: z.coerce.number().min(-180).max(180),
    maxLat: z.coerce.number().min(-90).max(90),
    maxLon: z.coerce.number().min(-180).max(180),
  })
  .refine((q) => q.maxLat > q.minLat && q.maxLon > q.minLon, {
    message: 'Les bornes maximales doivent dépasser les bornes minimales.',
  });

export const territoryCellsResponseSchema = z
  .object({
    items: z.array(territoryCellSchema),
    /** Plus de `TERRITORY_MAX_CELLS` cellules dans la zone : zoomer pour tout voir. */
    truncated: z.boolean(),
    /**
     * La zone de carte est hors de la zone pilote de la bêta : les territoires ne
     * s'y jouent pas. Absent des API antérieures au flag : traiter comme `false`.
     */
    outsidePilotArea: z.boolean().optional(),
  })
  .meta({ id: 'TerritoryCellsResponse' });

export const zoneSchema = z
  .object({
    id: z.uuid(),
    cellCount: z.number().int(),
    /** Centre approximatif, pour situer la zone sur la carte. */
    center: latLonSchema,
    defenderCreatureId: z.uuid().nullable(),
    aiProfile: aiProfileSchema,
    shieldUntil: z.iso.datetime().nullable(),
    /** Entamée par les assauts à distance ; remonte de 25 par jour et à chaque passage. */
    garrison: z.object({ current: z.number().int(), max: z.number().int() }),
    /** Non parcourue depuis 7 jours : garnison plafonnée à la moitié. */
    vulnerable: z.boolean(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Zone' });

export const zoneListResponseSchema = z
  .object({ items: z.array(zoneSchema) })
  .meta({ id: 'ZoneListResponse' });

export const zoneIdParamsSchema = z.object({ zoneId: z.uuid() });

export const updateZoneDefenseRequestSchema = z
  .object({
    /** `null` : retirer le défenseur (la zone se prend alors sans combat). */
    defenderCreatureId: z.uuid().nullable(),
    aiProfile: aiProfileSchema,
  })
  .meta({ id: 'UpdateZoneDefenseRequest' });

export const siegeStatusSchema = z.enum(['pending', 'won', 'lost']).meta({ id: 'SiegeStatus' });

export const siegeSchema = z
  .object({
    id: z.uuid(),
    /** Du point de vue du joueur : il attaque ou il défend. */
    role: z.enum(['attacker', 'defender']),
    /** `won` / `lost` : issue pour l'attaquant. */
    status: siegeStatusSchema,
    zoneId: z.uuid().nullable(),
    /** Cellules en jeu : celles traversées par la sortie de l'attaquant. */
    cellCount: z.number().int(),
    center: latLonSchema,
    battleId: z.uuid().nullable(),
    expiresAt: z.iso.datetime(),
    createdAt: z.iso.datetime(),
    resolvedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'Siege' });

export const siegeListResponseSchema = z
  .object({ items: z.array(siegeSchema) })
  .meta({ id: 'SiegeListResponse' });

export const siegeIdParamsSchema = z.object({ siegeId: z.uuid() });

/**
 * Assaut à distance : un combat contre le défenseur d'une zone, jouable partout.
 * Gagné, il entame la garnison ; il ne prend jamais de cellule.
 */
export const assaultSchema = z
  .object({
    id: z.uuid(),
    role: z.enum(['attacker', 'defender']),
    zoneId: z.uuid().nullable(),
    /** Issue pour le joueur ; `null` tant que le combat n'est pas terminé. */
    result: z.enum(['won', 'lost']).nullable(),
    /** Points de garnison retirés à la zone. */
    damage: z.number().int(),
    /** Combat : à jouer pour l'attaquant, à revoir une fois terminé pour le défenseur. */
    battleId: z.uuid().nullable(),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: 'Assault' });

export const assaultListResponseSchema = z
  .object({
    items: z.array(assaultSchema),
    /** Assauts à distance encore possibles aujourd'hui (jour UTC). */
    assaultsLeft: z.number().int().min(0),
  })
  .meta({ id: 'AssaultListResponse' });

/** Rente quotidienne des cellules tenues. */
export const rentSchema = z
  .object({
    cells: z.number().int(),
    /** Foulées de la rente du jour. */
    amount: z.number().int(),
    claimedToday: z.boolean(),
  })
  .meta({ id: 'Rent' });

/** Ce qu'une sortie a changé sur la carte. */
export const territoryOutcomeSchema = z
  .object({
    /** Cellules neutres capturées. */
    capturedCells: z.number().int(),
    /** Cellules déjà à soi, entretenues (le délai de 30 jours repart). */
    refreshedCells: z.number().int(),
    /** Cellules prises sans combat à des zones ennemies non défendues. */
    takenCells: z.number().int(),
    /** Sièges déclenchés, à jouer sous 24 h. */
    sieges: z.array(siegeSchema),
  })
  .meta({ id: 'TerritoryOutcome' });

export type AiProfileDto = z.infer<typeof aiProfileSchema>;
export type TerritoryCell = z.infer<typeof territoryCellSchema>;
export type TerritoryCellsQuery = z.output<typeof territoryCellsQuerySchema>;
export type TerritoryCellsResponse = z.infer<typeof territoryCellsResponseSchema>;
export type Zone = z.infer<typeof zoneSchema>;
export type ZoneListResponse = z.infer<typeof zoneListResponseSchema>;
export type UpdateZoneDefenseRequest = z.infer<typeof updateZoneDefenseRequestSchema>;
export type Siege = z.infer<typeof siegeSchema>;
export type Assault = z.infer<typeof assaultSchema>;
export type AssaultListResponse = z.infer<typeof assaultListResponseSchema>;
export type Rent = z.infer<typeof rentSchema>;
export type SiegeListResponse = z.infer<typeof siegeListResponseSchema>;
export type TerritoryOutcome = z.infer<typeof territoryOutcomeSchema>;
