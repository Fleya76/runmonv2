import { z } from 'zod';

export const MissionErrorCode = {
  NotFound: 'MISSION_NOT_FOUND',
  NotCompleted: 'MISSION_NOT_COMPLETED',
  AlreadyClaimed: 'MISSION_ALREADY_CLAIMED',
  /** Un seul remplacement par jour, sur une mission du jour non réclamée. */
  CannotReroll: 'MISSION_CANNOT_REROLL',
} as const;

const rewardSchema = z.object({ foulees: z.number().int(), xp: z.number().int() });

export const missionSchema = z
  .object({
    /** Jour UTC de la mission (`AAAA-MM-JJ`). */
    day: z.iso.date(),
    slot: z.number().int().min(0),
    missionId: z.string(),
    /** `run` : demande de sortir ; `home` : jouable partout. */
    kind: z.enum(['run', 'home']),
    title: z.string(),
    target: z.number().int(),
    progress: z.number().int(),
    completed: z.boolean(),
    claimed: z.boolean(),
    reward: rewardSchema,
  })
  .meta({ id: 'Mission' });

export const weeklyMissionSchema = z
  .object({
    slot: z.number().int().min(0),
    missionId: z.string(),
    kind: z.enum(['run', 'home']),
    title: z.string(),
    target: z.number().int(),
    progress: z.number().int(),
    completed: z.boolean(),
    claimed: z.boolean(),
    foulees: z.number().int(),
  })
  .meta({ id: 'WeeklyMission' });

/** Missions de la semaine (lundi UTC) et leur coffre, qui s'ouvre à 3 missions sur 4. */
export const weeklyMissionsSchema = z
  .object({
    /** Lundi de la semaine (`AAAA-MM-JJ`). */
    weekStart: z.iso.date(),
    items: z.array(weeklyMissionSchema),
    chest: z.object({
      needed: z.number().int(),
      completed: z.number().int(),
      ready: z.boolean(),
      claimed: z.boolean(),
      foulees: z.number().int(),
    }),
  })
  .meta({ id: 'WeeklyMissions' });

/** Missions du jour, puis celles de la veille encore réclamables. */
export const missionListResponseSchema = z
  .object({
    items: z.array(missionSchema),
    /** Remplacements encore possibles aujourd'hui. */
    rerollsLeft: z.number().int().min(0),
    weekly: weeklyMissionsSchema,
  })
  .meta({ id: 'MissionListResponse' });

export const missionParamsSchema = z.object({
  day: z.iso.date(),
  slot: z.coerce.number().int().min(0).max(9),
});

export const weeklySlotParamsSchema = z.object({ slot: z.coerce.number().int().min(0).max(9) });

export const claimMissionResponseSchema = z
  .object({
    mission: missionSchema,
    /** Réellement accordé : l'XP peut être réduite par le plafond quotidien. */
    granted: rewardSchema,
  })
  .meta({ id: 'ClaimMissionResponse' });

export type Mission = z.infer<typeof missionSchema>;
export type WeeklyMission = z.infer<typeof weeklyMissionSchema>;
export type WeeklyMissions = z.infer<typeof weeklyMissionsSchema>;
export type MissionListResponse = z.infer<typeof missionListResponseSchema>;
export type MissionParams = z.output<typeof missionParamsSchema>;
export type ClaimMissionResponse = z.infer<typeof claimMissionResponseSchema>;
