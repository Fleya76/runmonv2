/**
 * Décision de jeu pour une sortie reçue : statut, XP créditée, gains de
 * l'équipe et rencontre. Fonction pure : toutes les entrées (historique,
 * équipe, météo, graine) sont lues par l'application sous le verrou du joueur.
 */
import {
  type ActivityKind,
  applyRunToTeam,
  type CreatureGain,
  type CreatureState,
  creditableXp,
  createRng,
  DUPLICATE_OVERLAP_RATIO,
  type ElementType,
  type Essences,
  essencesForRun,
  fouleesForRun,
  getSpecies,
  isLinearTrack,
  restBonusXp,
  restDays,
  rollDrops,
  RULES,
  type RunContext,
  runCategories,
  streakWeeks,
  type TerrainTag,
  timeOverlapRatio,
  type TrackSummary,
  type Weather,
} from '@runmon/game-core';

const DAY_MS = 24 * 3600 * 1000;
/** Plus rapide que l'habitude : au moins 5 % sous l'allure moyenne des 4 dernières semaines. */
const FASTER_THAN_USUAL_RATIO = 0.95;

export interface ActivityHistory {
  /** XP déjà créditée le même jour (UTC) que le départ de la sortie. */
  creditedSameDayM: number;
  /** Sorties acceptées qui chevauchent celle-ci dans le temps. */
  overlapping: { startedAt: number; endedAt: number }[];
  /** Départs des sorties acceptées des 10 dernières semaines (streak, régularité). */
  recentStarts: number[];
  /** Allure moyenne habituelle (s/km) sur ce type d'activité, si l'historique suffit. */
  usualPaceSPerKm: number | null;
  /** Aucune sortie acceptée avant celle-ci : sa première rencontre est garantie (règles v6). */
  firstAcceptedRun?: boolean;
  /** XP déjà créditée le même jour par des traces importées d'un fichier (GPX, santé). */
  importedSameDayM?: number;
}

export type TeamMember = CreatureState & { id: string };

export interface ActivityOutcome {
  status: 'accepted' | 'rejected' | 'duplicate';
  statusReason: string | null;
  creditedXp: number;
  categories: ElementType[];
  /** Nouveaux états à enregistrer (vide si rien ne change). */
  updatedCreatures: TeamMember[];
  gains: (CreatureGain & { creatureId: string })[];
  /** Rencontres tirées, dans l'ordre (3 au plus). */
  dropSpeciesIds: string[];
  /** Bonus de repos ajouté à l'XP des créatures (pas à `creditedXp`, qui sert au plafond). */
  restBonus: { days: number; xp: number };
  essences: Essences;
  foulees: number;
}

export function decideActivity(input: {
  kind: ActivityKind;
  summary: TrackSummary;
  weather: Weather | null;
  /** Milieux traversés ; vide si inconnus. */
  terrain?: readonly TerrainTag[];
  /** Coureurs de la sortie, soi compris (1 : seul). */
  groupSize?: number;
  /**
   * Trace importée d'un fichier ou d'une application de santé : son propre plafond
   * quotidien, plus bas (règles v6), en plus du plafond général.
   */
  fileImport?: boolean;
  localHour: number;
  history: ActivityHistory;
  team: { active: TeamMember | null; others: TeamMember[] };
  seed: number;
}): ActivityOutcome {
  const { summary, history } = input;
  const nothing = {
    creditedXp: 0,
    categories: [],
    updatedCreatures: [],
    gains: [],
    dropSpeciesIds: [],
    restBonus: { days: 0, xp: 0 },
    essences: {},
    foulees: 0,
  };

  if (summary.rejection) {
    return { status: 'rejected', statusReason: summary.rejection, ...nothing };
  }
  const span = { startedAt: summary.startedAt, endedAt: summary.endedAt };
  if (
    history.overlapping.some((other) => timeOverlapRatio(span, other) > DUPLICATE_OVERLAP_RATIO)
  ) {
    return { status: 'duplicate', statusReason: 'OVERLAPS_EXISTING_ACTIVITY', ...nothing };
  }

  const km = summary.validDistanceM / 1000;
  const pace = km > 0 ? summary.durationS / km : null;
  const context: RunContext = {
    kind: input.kind,
    distanceM: summary.validDistanceM,
    durationS: summary.durationS,
    elevationGainM: summary.elevationGainM,
    localHour: input.localHour,
    weather: input.weather,
    terrain: input.terrain ?? [],
    groupSize: input.groupSize ?? 1,
    isLinear: isLinearTrack(summary),
    fasterThanUsual:
      pace !== null &&
      history.usualPaceSPerKm !== null &&
      pace < history.usualPaceSPerKm * FASTER_THAN_USUAL_RATIO,
  };
  const categories = runCategories(context);
  const generalXp = creditableXp({
    validDistanceM: summary.validDistanceM,
    kind: input.kind,
    alreadyCreditedTodayM: history.creditedSameDayM,
  });
  const creditedXp = input.fileImport
    ? Math.min(generalXp, Math.max(0, RULES.import.dailyXpCapM - (history.importedSameDayM ?? 0)))
    : generalXp;

  const active = input.team.active;
  if (creditedXp === 0 || !active) {
    // Plafond quotidien atteint : la sortie est enregistrée mais ne rapporte rien,
    // pas même une rencontre (sinon le plafond se contourne en multipliant les sorties).
    return { status: 'accepted', statusReason: null, ...nothing, categories };
  }

  const runsLast7Days =
    history.recentStarts.filter((start) => start > summary.startedAt - 7 * DAY_MS).length + 1;
  const previousStart = history.recentStarts.reduce<number | null>(
    (latest, start) =>
      start < summary.startedAt && (latest === null || start > latest) ? start : latest,
    null,
  );
  const days = restDays(previousStart, summary.startedAt);
  const bonusXp = restBonusXp(creditedXp, days);
  const applied = applyRunToTeam({
    active,
    others: input.team.others,
    creditedXp: creditedXp + bonusXp,
    context,
    runsLast7Days,
  });

  const drops = rollDrops(context, createRng(input.seed), {
    streakWeeks: streakWeeks([...history.recentStarts, summary.startedAt], summary.startedAt),
    firstRun: history.firstAcceptedRun === true,
  });

  return {
    status: 'accepted',
    statusReason: null,
    creditedXp,
    categories,
    updatedCreatures: [applied.active, ...applied.others.map((o) => o.creature)],
    gains: [
      { creatureId: active.id, ...applied.activeGain },
      ...applied.others.map((o) => ({ creatureId: o.creature.id, ...o.gain })),
    ],
    dropSpeciesIds: drops.map((species) => species.id),
    restBonus: { days, xp: bonusXp },
    essences: essencesForRun(categories, creditedXp, getSpecies(active.speciesId).type),
    foulees: fouleesForRun(creditedXp),
  };
}

/**
 * Tolérance sur l'horloge de l'appareil : une sortie qui finit quelques minutes
 * « dans le futur » (téléphone en avance) reste acceptée.
 */
export const CLOCK_SKEW_MS = 10 * 60 * 1000;

/**
 * Une sortie, quelle que soit sa source, doit dater des `RULES.import.maxAgeDays`
 * derniers jours et ne pas finir dans le futur. Sans cette borne, une sortie datée
 * d'un autre jour échappe au plafond quotidien d'XP, et une sortie datée dans le futur
 * compte pour toutes les missions, raids et quêtes jusqu'à sa date.
 */
export function isWithinAcceptedWindow(
  span: { startedAt: number; endedAt: number },
  now: number,
): boolean {
  const oldest = now - RULES.import.maxAgeDays * DAY_MS;
  return span.startedAt >= oldest && span.endedAt <= now + CLOCK_SKEW_MS;
}

/** Heure locale approchée par la longitude, quand le fuseau réel est inconnu. */
export function approximateUtcOffsetSeconds(longitude: number): number {
  return Math.round(longitude / 15) * 3600;
}

export function localHourAt(timestampMs: number, utcOffsetSeconds: number): number {
  return new Date(timestampMs + utcOffsetSeconds * 1000).getUTCHours();
}
