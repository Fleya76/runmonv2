import { BATTLE_ARENAS, BattleErrorCode as EngineErrorCode, STATUS_KINDS } from '@runmon/game-core';
import { z } from 'zod';
import { nullable } from '../common/nullable.js';

export const BattleErrorCode = {
  /** Codes des règles du moteur (`BATTLE_NOT_ENOUGH_BREATH`, `BATTLE_ENDED`…). */
  ...EngineErrorCode,
  NotFound: 'BATTLE_NOT_FOUND',
  /** Le numéro d'étape envoyé ne correspond pas à l'état du combat. */
  StepMismatch: 'BATTLE_STEP_MISMATCH',
  /** Le joueur n'a pas de créature active pour combattre. */
  NoActiveCreature: 'BATTLE_NO_ACTIVE_CREATURE',
} as const;

/** Camp `a` : le joueur ; camp `b` : son adversaire (créature sauvage ou défenseur). */
export const battleSideSchema = z.enum(['a', 'b']).meta({ id: 'BattleSide' });
export const statusKindSchema = z.enum(STATUS_KINDS).meta({ id: 'StatusKind' });
const stageStatSchema = z.enum(['atk', 'def', 'spd']);

export const battleFighterSchema = z
  .object({
    /** Créature du joueur ; `null` pour une créature sauvage. */
    creatureId: z.uuid().nullable(),
    speciesId: z.string(),
    level: z.number().int(),
    hp: z.number().int(),
    maxHp: z.number().int(),
    breath: z.number().int(),
    maxBreath: z.number().int(),
    status: z.object({ kind: statusKindSchema, turnsLeft: z.number().int() }).nullable(),
    stages: z.object({ atk: z.number().int(), def: z.number().int(), spd: z.number().int() }),
    /** Identifiants des capacités connues (catalogue de `@runmon/game-core`). */
    moves: z.array(z.string()),
  })
  .meta({ id: 'BattleFighter' });

export const battleTeamSchema = z
  .object({ active: z.number().int(), fighters: z.array(battleFighterSchema) })
  .meta({ id: 'BattleTeam' });

const side = battleSideSchema;
const fighter = z.number().int();
const turn = z.number().int();

/** Journal d'un combat : de quoi animer chaque tour côté client. */
export const battleEventSchema = z
  .discriminatedUnion('kind', [
    z.object({
      kind: z.literal('switch'),
      turn,
      side,
      from: fighter,
      to: fighter,
      replacement: z.boolean(),
    }),
    z.object({ kind: z.literal('move'), turn, side, fighter, move: z.string() }),
    z.object({ kind: z.literal('cramp'), turn, side, fighter }),
    z.object({ kind: z.literal('dodge'), turn, side, fighter }),
    z.object({
      kind: z.literal('damage'),
      turn,
      side,
      fighter,
      amount: z.number().int(),
      hpAfter: z.number().int(),
      source: z.enum(['move', 'burn']),
      crit: z.boolean(),
      effectiveness: z.number(),
    }),
    z.object({
      kind: z.literal('heal'),
      turn,
      side,
      fighter,
      amount: z.number().int(),
      hpAfter: z.number().int(),
    }),
    z.object({
      kind: z.literal('stage'),
      turn,
      side,
      fighter,
      stat: stageStatSchema,
      delta: z.number().int(),
      stage: z.number().int(),
    }),
    z.object({ kind: z.literal('status'), turn, side, fighter, status: statusKindSchema }),
    z.object({ kind: z.literal('status-end'), turn, side, fighter, status: statusKindSchema }),
    z.object({
      kind: z.literal('breath'),
      turn,
      side,
      fighter,
      amount: z.number().int(),
      breathAfter: z.number().int(),
    }),
    z.object({ kind: z.literal('dodge-up'), turn, side, fighter, turns: z.number().int() }),
    z.object({ kind: z.literal('ko'), turn, side, fighter }),
    z.object({
      kind: z.literal('capture'),
      turn,
      side,
      chance: z.number(),
      success: z.boolean(),
    }),
    z.object({ kind: z.literal('forfeit'), turn, side }),
    z.object({
      kind: z.literal('end'),
      turn,
      winner: side.nullable(),
      reason: z.enum(['ko', 'forfeit', 'turn-limit', 'capture']),
    }),
  ])
  .meta({ id: 'BattleEvent' });

/**
 * Issue pour le joueur. Rencontre : capturée, échappée (combat gagné, capture
 * ratée), perdue, ou fuite. Siège : gagné (cellules prises), perdu, ou fuite.
 */
export const battleResultSchema = z
  .enum(['captured', 'escaped', 'lost', 'fled', 'won'])
  .meta({ id: 'BattleResult' });

/** Décor d'une rencontre sauvage, tiré de la sortie qui l'a fait apparaître. */
export const battleArenaSchema = z.enum(BATTLE_ARENAS).meta({ id: 'BattleArena' });

/**
 * Gains réellement crédités au joueur qui consulte, une fois le combat terminé
 * (plafond quotidien d'XP compris).
 */
export const battleRewardsSchema = z
  .object({
    foulees: z.number().int(),
    /** XP « Partout » donnée à la créature active. */
    xp: z.number().int(),
  })
  .meta({ id: 'BattleRewards' });

/**
 * Combat, du point de vue de l'appelant : son camp est toujours `a`. Le défenseur
 * d'un siège peut revoir le combat une fois terminé ; les camps et l'issue sont
 * alors inversés pour lui.
 */
export const battleSchema = z
  .object({
    id: z.uuid(),
    /**
     * `wild` : rencontre ; `siege` : zone ennemie ; `duel` : duel de ligue ;
     * `assault` : assaut à distance contre une zone.
     */
    mode: z.enum(['wild', 'siege', 'duel', 'assault']),
    /**
     * `owner` : le joueur qui a engagé le combat. `defender` : le défenseur d'un siège,
     * en lecture seule ; camps et issue sont alors inversés pour lui.
     */
    perspective: z.enum(['owner', 'defender']),
    /** Rencontre à l'origine du combat (mode `wild`). */
    dropId: z.uuid().nullable(),
    /** Siège à l'origine du combat (mode `siege`). */
    siegeId: z.uuid().nullable(),
    /** Duel de ligue à l'origine du combat (mode `duel`). */
    duelId: z.uuid().nullable(),
    /** Assaut à distance à l'origine du combat (mode `assault`). */
    assaultId: z.uuid().nullable(),
    status: z.enum(['active', 'finished']),
    /** Nombre d'actions jouées : à renvoyer avec la prochaine action. */
    step: z.number().int(),
    /** Nombre de tours joués (15 au plus). */
    turn: z.number().int(),
    /** Ce que le serveur attend du joueur : une action, un remplacement, ou rien. */
    expecting: z.enum(['action', 'replace']).nullable(),
    sides: z.object({ a: battleTeamSchema, b: battleTeamSchema }),
    /** Chance de réussir une capture maintenant (0 à 1) ; 0 hors rencontre. */
    captureChance: z.number(),
    result: nullable(battleResultSchema),
    events: z.array(battleEventSchema),
    /** Sans action d'ici là, le combat se termine en combat rapide. */
    expiresAt: z.iso.datetime().nullable(),
    createdAt: z.iso.datetime(),
    finishedAt: z.iso.datetime().nullable(),
    /**
     * Gains du joueur qui consulte (duel, assaut), une fois le combat terminé ;
     * `null` en cours de combat ou pour un mode sans gain (rencontre, siège).
     */
    rewards: nullable(battleRewardsSchema),
    /**
     * Décor d'une rencontre sauvage (route, ville, forêt, montagne, berge) ; `null`
     * pour les autres modes, qui ont le leur (arène de ligue, ville assiégée).
     */
    arena: nullable(battleArenaSchema),
  })
  .meta({ id: 'Battle' });

export const battleActionSchema = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('move'), move: z.string().min(1).max(64) }),
    z.object({ kind: z.literal('switch'), to: z.number().int().min(0).max(10) }),
    z.object({ kind: z.literal('capture') }),
    /** Abandon : la créature sauvage s'enfuit. */
    z.object({ kind: z.literal('flee') }),
    /** Laisser l'IA finir le combat (combat rapide). */
    z.object({ kind: z.literal('auto') }),
  ])
  .meta({ id: 'BattleAction' });

export const battleTurnRequestSchema = z
  .object({
    /**
     * Valeur `step` du combat lue par le client. Une action déjà jouée
     * (`step` précédent) est ignorée et le combat est renvoyé tel quel.
     */
    step: z.number().int().min(0),
    action: battleActionSchema,
  })
  .meta({ id: 'BattleTurnRequest' });

export const battleIdParamsSchema = z.object({ battleId: z.uuid() });

export type BattleSide = z.infer<typeof battleSideSchema>;
export type BattleFighterDto = z.infer<typeof battleFighterSchema>;
export type BattleEventDto = z.infer<typeof battleEventSchema>;
export type BattleResultDto = z.infer<typeof battleResultSchema>;
export type Battle = z.infer<typeof battleSchema>;
export type BattleArena = z.infer<typeof battleArenaSchema>;
export type BattleRewards = z.infer<typeof battleRewardsSchema>;
export type BattleActionDto = z.infer<typeof battleActionSchema>;
export type BattleTurnRequest = z.infer<typeof battleTurnRequestSchema>;
