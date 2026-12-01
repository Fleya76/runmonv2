import { createRng } from './rng.js';
import { RULES } from './rules.js';

/** Ce qu'un joueur a fait un jour donné (UTC) : la progression des missions en découle. */
export interface DayStats {
  /** Distance validée des sorties acceptées. */
  distanceM: number;
  /** Combats terminés, tous modes confondus. */
  battlesPlayed: number;
  battlesWon: number;
  duelsPlayed: number;
  duelsWon: number;
  /** Pas éligibles (heures sans sortie, ADR 0028). */
  steps: number;
}

export const EMPTY_DAY_STATS: DayStats = {
  distanceM: 0,
  battlesPlayed: 0,
  battlesWon: 0,
  duelsPlayed: 0,
  duelsWon: 0,
  steps: 0,
};

export interface MissionDefinition {
  id: string;
  /** `run` : demande de sortir ; `home` : jouable partout. */
  kind: 'run' | 'home';
  metric: keyof DayStats;
  target: number;
  title: string;
  reward: { foulees: number; xp: number };
  /**
   * Ne se tire que pour un joueur qui a activé les pas avant le début du jour
   * (ADR 0028) : sinon la mission serait impossible.
   */
  requiresSteps?: boolean;
}

/** Ce que le tirage des missions doit savoir du joueur. */
export interface MissionDrawOptions {
  /** Pas activés avant le début du jour UTC tiré. */
  stepsEnabled?: boolean;
  /**
   * Distance habituelle d'une sortie (médiane des 4 semaines avant le jour), ou `null`
   * sans historique suffisant : la mission de course se cale dessus (règles v6).
   */
  typicalRunM?: number | null;
}

const A = RULES.missions.adaptive;

/**
 * Missions de course à la mesure du joueur : cible entre 30 % et 120 % de sa sortie
 * habituelle (1 km toujours permis). Sans historique, la plus courte. Si aucune ne
 * convient, celle dont la cible est la plus proche.
 */
export function fittingRunMissions<T extends { target: number }>(
  missions: readonly T[],
  typicalM: number | null | undefined,
): T[] {
  const byTarget = [...missions].sort((a, b) => a.target - b.target);
  if (typicalM === null || typicalM === undefined || typicalM <= 0) return byTarget.slice(0, 1);
  const max = Math.max(1_000, typicalM * A.maxStretch);
  const min = typicalM * A.minShare;
  const fitting = byTarget.filter((mission) => mission.target <= max && mission.target >= min);
  if (fitting.length > 0) return fitting;
  const closest = byTarget.reduce<T | undefined>(
    (best, mission) =>
      !best || Math.abs(mission.target - typicalM) < Math.abs(best.target - typicalM)
        ? mission
        : best,
    undefined,
  );
  return closest ? [closest] : [];
}

const R = RULES.missions.reward;
const double = { foulees: R.foulees * 2, xp: R.xp };

/**
 * Catalogue des missions quotidiennes (ADR 0014). Une mission de course au plus
 * par jour, toujours remplaçable : le jeu ne doit jamais exiger de sortir.
 */
export const MISSIONS: readonly MissionDefinition[] = [
  {
    id: 'move-1k',
    kind: 'run',
    metric: 'distanceM',
    target: 1_000,
    title: 'Parcourez 1 km, en marchant ou en courant',
    reward: R,
  },
  {
    id: 'move-3k',
    kind: 'run',
    metric: 'distanceM',
    target: 3_000,
    title: 'Parcourez 3 km',
    reward: double,
  },
  {
    id: 'move-5k',
    kind: 'run',
    metric: 'distanceM',
    target: 5_000,
    title: 'Parcourez 5 km',
    reward: { foulees: R.foulees * 3, xp: R.xp },
  },
  {
    id: 'duel-1',
    kind: 'home',
    metric: 'duelsPlayed',
    target: 1,
    title: 'Jouez 1 duel de ligue',
    reward: R,
  },
  {
    id: 'duel-3',
    kind: 'home',
    metric: 'duelsPlayed',
    target: 3,
    title: 'Jouez 3 duels de ligue',
    reward: double,
  },
  {
    id: 'duel-win-1',
    kind: 'home',
    metric: 'duelsWon',
    target: 1,
    title: 'Gagnez 1 duel de ligue',
    reward: R,
  },
  {
    id: 'duel-win-2',
    kind: 'home',
    metric: 'duelsWon',
    target: 2,
    title: 'Gagnez 2 duels de ligue',
    reward: double,
  },
  {
    id: 'battle-2',
    kind: 'home',
    metric: 'battlesPlayed',
    target: 2,
    title: 'Terminez 2 combats, quels qu’ils soient',
    reward: R,
  },
  {
    id: 'battle-win-1',
    kind: 'home',
    metric: 'battlesWon',
    target: 1,
    title: 'Gagnez 1 combat, quel qu’il soit',
    reward: R,
  },
  {
    id: 'steps-5k',
    kind: 'home',
    metric: 'steps',
    target: 5_000,
    title: 'Faites 5 000 pas en dehors de vos sorties',
    reward: R,
    requiresSteps: true,
  },
  {
    id: 'steps-10k',
    kind: 'home',
    metric: 'steps',
    target: 10_000,
    title: 'Faites 10 000 pas en dehors de vos sorties',
    reward: double,
    requiresSteps: true,
  },
];

/** Les missions de pas restent hors du tirage tant que le joueur ne les a pas activées. */
function drawable(mission: MissionDefinition, options: MissionDrawOptions): boolean {
  return !mission.requiresSteps || options.stepsEnabled === true;
}

export function findMission(id: string): MissionDefinition | undefined {
  return MISSIONS.find((mission) => mission.id === id);
}

/** Numéro du jour UTC d'un instant : la clé des missions quotidiennes. */
export function utcDayIndex(timestampMs: number): number {
  return Math.floor(timestampMs / (24 * 3600 * 1000));
}

/** Graine stable pour un joueur et un jour : mêmes missions à chaque lecture. */
function seedFor(key: string, day: number): number {
  let hash = day | 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (Math.imul(hash, 31) + key.charCodeAt(index)) | 0;
  }
  return hash >>> 0;
}

function pick<T>(items: readonly T[], roll: number): T | undefined {
  return items[Math.min(items.length - 1, Math.floor(roll * items.length))];
}

/**
 * Missions du jour d'un joueur : une de course, puis des missions jouables
 * partout, toutes distinctes. Déterministe pour un joueur et un jour.
 */
export function dailyMissions(
  playerId: string,
  day: number,
  options: MissionDrawOptions = {},
): MissionDefinition[] {
  const rng = createRng(seedFor(playerId, day));
  const run = pick(
    fittingRunMissions(
      MISSIONS.filter((mission) => mission.kind === 'run'),
      options.typicalRunM,
    ),
    rng.next(),
  );
  const chosen: MissionDefinition[] = run ? [run] : [];
  while (chosen.length < RULES.missions.perDay) {
    const pool = MISSIONS.filter(
      (mission) =>
        mission.kind === 'home' && !chosen.includes(mission) && drawable(mission, options),
    );
    const next = pick(pool, rng.next());
    if (!next) break;
    chosen.push(next);
  }
  return chosen;
}

/**
 * Mission de remplacement : toujours jouable partout, différente de celles du
 * jour. `null` s'il n'en reste aucune.
 */
export function rerollMission(
  playerId: string,
  day: number,
  slot: number,
  currentIds: readonly string[],
  options: MissionDrawOptions = {},
): MissionDefinition | null {
  const rng = createRng(seedFor(`${playerId}:reroll:${slot}`, day));
  const pool = MISSIONS.filter(
    (mission) =>
      mission.kind === 'home' && !currentIds.includes(mission.id) && drawable(mission, options),
  );
  return pick(pool, rng.next()) ?? null;
}

/** Avancement d'une mission, borné à sa cible. */
export function missionProgress(mission: MissionDefinition, stats: DayStats): number {
  return Math.min(mission.target, Math.max(0, stats[mission.metric]));
}

/** Ce qu'un joueur a fait depuis le début de la semaine (lundi UTC). */
export interface WeekStats {
  distanceM: number;
  /** Sorties acceptées. */
  runs: number;
  duelsWon: number;
  battlesWon: number;
}

export const EMPTY_WEEK_STATS: WeekStats = { distanceM: 0, runs: 0, duelsWon: 0, battlesWon: 0 };

export interface WeeklyMissionDefinition {
  id: string;
  kind: 'run' | 'home';
  metric: keyof WeekStats;
  target: number;
  title: string;
  foulees: number;
}

/** Catalogue des missions de la semaine (ADR 0021) : des Foulées, pas d'XP. */
export const WEEKLY_MISSIONS: readonly WeeklyMissionDefinition[] = [
  {
    id: 'week-move-10k',
    kind: 'run',
    metric: 'distanceM',
    target: 10_000,
    title: 'Parcourez 10 km dans la semaine',
    foulees: 80,
  },
  {
    id: 'week-move-20k',
    kind: 'run',
    metric: 'distanceM',
    target: 20_000,
    title: 'Parcourez 20 km dans la semaine',
    foulees: 150,
  },
  {
    id: 'week-runs-3',
    kind: 'run',
    metric: 'runs',
    target: 3,
    title: 'Faites 3 sorties dans la semaine',
    foulees: 100,
  },
  {
    id: 'week-duels-5',
    kind: 'home',
    metric: 'duelsWon',
    target: 5,
    title: 'Gagnez 5 duels de ligue',
    foulees: 80,
  },
  {
    id: 'week-duels-10',
    kind: 'home',
    metric: 'duelsWon',
    target: 10,
    title: 'Gagnez 10 duels de ligue',
    foulees: 150,
  },
  {
    id: 'week-battles-5',
    kind: 'home',
    metric: 'battlesWon',
    target: 5,
    title: 'Gagnez 5 combats, quels qu’ils soient',
    foulees: 60,
  },
  {
    id: 'week-battles-12',
    kind: 'home',
    metric: 'battlesWon',
    target: 12,
    title: 'Gagnez 12 combats, quels qu’ils soient',
    foulees: 120,
  },
];

/**
 * Missions de la semaine d'un joueur : une de course, trois jouables partout,
 * toutes distinctes. Le coffre s'ouvre à 3 missions sur 4 : il reste accessible
 * sans sortir.
 */
export function weeklyMissions(
  playerId: string,
  week: number,
  options: {
    /**
     * Distance hebdomadaire moyenne des 4 semaines précédentes, ou `null` sans sortie :
     * les missions de distance au-delà de 130 % (10 km sans historique) ne sont pas tirées.
     */
    typicalWeekM?: number | null;
  } = {},
): WeeklyMissionDefinition[] {
  const rng = createRng(seedFor(`${playerId}:week`, week));
  const limit =
    options.typicalWeekM === null || options.typicalWeekM === undefined
      ? A.weeklyDefaultLimitM
      : options.typicalWeekM * A.weeklyStretch;
  const run = pick(
    WEEKLY_MISSIONS.filter(
      (mission) =>
        mission.kind === 'run' && (mission.metric !== 'distanceM' || mission.target <= limit),
    ),
    rng.next(),
  );
  const chosen: WeeklyMissionDefinition[] = run ? [run] : [];
  while (chosen.length < RULES.missions.weekly.perWeek) {
    const pool = WEEKLY_MISSIONS.filter(
      (mission) => mission.kind === 'home' && !chosen.includes(mission),
    );
    const next = pick(pool, rng.next());
    if (!next) break;
    chosen.push(next);
  }
  return chosen;
}

export function weeklyProgress(mission: WeeklyMissionDefinition, stats: WeekStats): number {
  return Math.min(mission.target, Math.max(0, stats[mission.metric]));
}
