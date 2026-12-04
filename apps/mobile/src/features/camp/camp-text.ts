import type { Creature, Player } from '@runmon/contracts';
import { ACTIVE_WEEK_MIN_RUNS, RULES } from '@runmon/game-core';
import { pick } from '../../shared/i18n/messages';
import type { DayPhase } from '../../shared/components/camp-backdrop';
import { formatDistance, formatNumber } from '../../shared/lib/format';
import { campMessages } from './i18n';

export type { DayPhase };

/** Moment de la journée : le ciel du Camp suit l'heure locale. */
export function dayPhase(hour: number): DayPhase {
  if (hour >= 5 && hour < 9) return 'dawn';
  if (hour >= 9 && hour < 17) return 'day';
  if (hour >= 17 && hour < 21) return 'dusk';
  return 'night';
}

/** Récompenses prêtes à réclamer : missions du jour, de la semaine et coffre hebdomadaire. */
interface Claimable {
  completed: boolean;
  claimed: boolean;
}

export function claimableCount(
  missions:
    | {
        items: readonly Claimable[];
        weekly: { items: readonly Claimable[]; chest: { ready: boolean; claimed: boolean } };
      }
    | undefined,
): number {
  if (!missions) return 0;
  const ready = (item: Claimable) => item.completed && !item.claimed;
  const chest = missions.weekly.chest.ready && !missions.weekly.chest.claimed ? 1 : 0;
  return missions.items.filter(ready).length + missions.weekly.items.filter(ready).length + chest;
}

/** Ce que la bulle propose de faire quand on la touche. */
export type CampTarget = 'drops' | 'creature' | 'creatures' | 'missions' | 'sieges' | 'run' | null;

export interface CampMessage {
  text: string;
  hint: string | null;
  target: CampTarget;
}

/**
 * Message de la bulle au-dessus de la créature active : l'information la plus
 * utile du moment, par priorité (docs/design/direction-artistique.md § 4.1).
 */
/** Ce que le Camp lit du joueur pour parler de la prochaine sortie. */
/** Au-delà, l'arriéré de rencontres s'affiche sans compte précis ni rouge (ADR 0035). */
export const CALM_DROPS = 3;

export type RunState = Pick<
  Player,
  'streakWeeks' | 'restWeeks' | 'restWeekUsed' | 'runsThisWeek' | 'restDays'
> & {
  totals: Pick<Player['totals'], 'activities'>;
};

type ActiveCreature = Pick<Creature, 'level' | 'xpIntoLevel' | 'xpForNextLevel'>;

/** Sorties qui manquent cette semaine pour qu'elle compte dans la série (0 : semaine validée). */
export function runsMissingThisWeek(run: Pick<RunState, 'runsThisWeek'>): number {
  return Math.max(0, ACTIVE_WEEK_MIN_RUNS - run.runsThisWeek);
}

/** Une série en cours que la semaine peut encore casser. */
/**
 * Série en jeu cette semaine. Une semaine de repos en réserve la protège (ADR 0035) :
 * le Camp ne presse alors pas le joueur de courir.
 */
function streakAtRisk(run: RunState): boolean {
  return run.streakWeeks > 0 && run.restWeeks === 0 && runsMissingThisWeek(run) > 0;
}

/** Distance restante avant le niveau suivant (1 XP = 1 m), `null` au niveau maximal. */
function metersToNextLevel(active: ActiveCreature): number | null {
  if (active.xpForNextLevel <= 0) return null;
  return active.xpForNextLevel - active.xpIntoLevel;
}

export function campMessage(state: {
  drops: number;
  claimable: number;
  sieges: number;
  active:
    | (ActiveCreature & {
        evolution: Pick<Creature['evolution'], 'canEvolve'>;
      })
    | undefined;
  activeName: string;
  /** `undefined` tant que le joueur n'est pas chargé. */
  run: RunState | undefined;
  /**
   * Créatures pas encore chargées : `active` absent ne veut pas encore dire « aucune
   * créature active ». La bulle attend au lieu d'envoyer le joueur en choisir une.
   */
  loading?: boolean;
}): CampMessage {
  const { drops, claimable, sieges, active, activeName, run, loading = false } = state;
  const t = pick(campMessages).bubble;
  if (drops > 0) {
    // Au-delà de 3, un compte précis se lit comme une dette (ADR 0035) : elles attendent.
    if (drops > CALM_DROPS) return { text: t.manyDrops, hint: t.seeRarest, target: 'drops' };
    return { text: t.drops(drops), hint: t.fight, target: 'drops' };
  }
  if (active?.evolution.canEvolve) {
    return { text: t.canEvolve(activeName), hint: t.openSheet, target: 'creature' };
  }
  if (claimable > 0) {
    return { text: t.rewards(claimable), hint: t.seeQuests, target: 'missions' };
  }
  if (sieges > 0) {
    return { text: t.sieges(sieges), hint: t.launch, target: 'sieges' };
  }
  // La semaine de repos vient de servir : le dire, une semaine durant (ADR 0035).
  if (run?.restWeekUsed) {
    return { text: t.restUsed(weeksText(run.streakWeeks)), hint: null, target: null };
  }
  if (run && streakAtRisk(run)) {
    return { text: t.streakAtRisk(runsMissingThisWeek(run)), hint: t.goRun, target: 'run' };
  }
  if (!active && loading) {
    return { text: t.waking, hint: null, target: null };
  }
  if (!active) {
    return { text: t.pickActive, hint: t.seeCreatures, target: 'creatures' };
  }
  if (run?.totals.activities === 0) {
    return { text: t.firstRun(activeName), hint: t.firstRunHint, target: 'run' };
  }
  // Jour de repos (ADR 0035) : le repos se valorise, il ne se rattrape pas.
  if (run && run.restDays > 0 && runsMissingThisWeek(run) === 0) {
    return {
      text: t.resting(activeName, restBonusPercent(run.restDays)),
      hint: null,
      target: null,
    };
  }
  const left = metersToNextLevel(active);
  if (left === null) return { text: t.maxed(activeName), hint: null, target: null };
  return { text: t.toNextLevel(formatDistance(left), active.level + 1), hint: null, target: null };
}

/** Bonus d'XP de repos, en pourcentage, pour une sortie commencée maintenant. */
export function restBonusPercent(restDays: number): number {
  return Math.round(RULES.restBonus.perDay * restDays * 100);
}

export interface NextRunPanel {
  title: string;
  /** Trois lignes au plus, de la plus utile à la moins utile. */
  lines: string[];
}

const MAX_PERK_LINES = 3;

/**
 * Ce qu'une sortie rapporterait maintenant : le panneau du Camp montre les gains
 * à venir (pas des statistiques), seulement ceux qui s'appliquent au joueur.
 */
export function nextRunPanel(state: {
  run: RunState;
  active: ActiveCreature | undefined;
  activeName: string;
  /** Quêtes de course pas encore terminées (jour et semaine). */
  runMissions: number;
}): NextRunPanel {
  const { run, active, activeName, runMissions } = state;
  const t = pick(campMessages).panel;
  // Première sortie : seulement l'essentiel, pas encore de bonus de repos ni de série.
  if (run.totals.activities === 0) {
    return {
      title: t.firstTitle,
      lines: [active ? t.xpPerMeter(activeName) : t.xpPerMeterGeneric, t.dropFrom1km],
    };
  }

  const rest = restBonusPercent(run.restDays);
  const lines: string[] = [];
  const missing = runsMissingThisWeek(run);
  if (missing > 0 && run.streakWeeks > 0 && run.restWeeks > 0) {
    lines.push(t.protected(weeksText(run.streakWeeks)));
  } else if (missing > 0 && run.streakWeeks > 0) {
    lines.push(t.keepStreak(missing, weeksText(run.streakWeeks)));
  } else if (missing > 0) {
    lines.push(t.startStreak(missing));
  }
  const left = active ? metersToNextLevel(active) : null;
  if (active && left !== null) {
    lines.push(t.nextLevel(activeName, active.level + 1, formatDistance(left)));
  }
  if (rest > 0) lines.push(t.restBonus(rest));
  if (runMissions > 0) lines.push(t.quests(runMissions));
  if (lines.length === 0) lines.push(t.progress);
  return { title: t.title, lines: lines.slice(0, MAX_PERK_LINES) };
}

function weeksText(weeks: number): string {
  return pick(campMessages).weeks(formatNumber(weeks), weeks > 1);
}

/** Libellé accessible du raccourci « Quêtes » : les récompenses prêtes, au bon nombre. */
export function questsLabel(claimable: number): string {
  const t = pick(campMessages);
  if (claimable <= 0) return t.quick.quests;
  return t.questsLabel(formatNumber(claimable), claimable > 1);
}

/** Raccourci « Série » : semaines de série, et ce qui manque cette semaine. */
export function streakLabel(run: RunState): string {
  const t = pick(campMessages).streak;
  const missing = runsMissingThisWeek(run);
  const base = run.streakWeeks > 0 ? t.of(weeksText(run.streakWeeks)) : t.none;
  if (missing === 0) return t.done(base);
  if (run.restWeeks > 0 && run.streakWeeks > 0) return t.rest(base);
  return t.missing(base, missing);
}

/**
 * XP du jour gagnée sans courir (duels, missions, pas), dite comme un fait : pas
 * de plafond affiché ni de barre à remplir chaque jour (ADR 0035).
 */
export function homeXpText(today: number): string {
  return pick(campMessages).homeXp(formatNumber(today));
}

/** XP gagnée en courant : 1 XP par mètre, pour comparer à l'XP du jour sans courir. */
export function runXpExample(): string {
  return pick(campMessages).runXpExample(formatNumber(5000));
}

/**
 * Invitation à importer ses sorties récentes (Strava, Apple Santé, Health Connect,
 * GPX) : tant que le joueur n'a aucune sortie. Un coureur qui a déjà une montre
 * voit ainsi ses créatures progresser avant même de courir avec l'app.
 */
export function showImportInvite(run: Pick<RunState, 'totals'> | undefined): boolean {
  return run?.totals.activities === 0;
}

/**
 * Premier passage au Camp (aucune sortie) : le Camp se limite à la scène, à la
 * première sortie, à l'import et à la demande de mesure (ADR 0031, qui doit aussi
 * concerner les joueurs qui ne courront jamais). Quêtes, rencontres, série et XP
 * sans courir apparaissent après la première sortie, quand ils ont un sens.
 */
export function isFirstVisit(run: Pick<RunState, 'totals'> | undefined): boolean {
  return run?.totals.activities === 0;
}

export function importInvite() {
  return pick(campMessages).importInvite;
}
