import type { Creature, Player } from '@runmon/contracts';
import { ACTIVE_WEEK_MIN_RUNS, RULES } from '@runmon/game-core';
import { formatDistance, formatNumber } from '../../shared/lib/format';

/** Moment de la journée : le ciel du Camp suit l'heure locale. */
export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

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
export type CampTarget = 'drops' | 'creature' | 'missions' | 'sieges' | 'run' | null;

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
export type RunState = Pick<Player, 'streakWeeks' | 'runsThisWeek' | 'restDays'> & {
  totals: Pick<Player['totals'], 'activities'>;
};

type ActiveCreature = Pick<Creature, 'level' | 'xpIntoLevel' | 'xpForNextLevel'>;

/** Sorties qui manquent cette semaine pour qu'elle compte dans la série (0 : semaine validée). */
export function runsMissingThisWeek(run: Pick<RunState, 'runsThisWeek'>): number {
  return Math.max(0, ACTIVE_WEEK_MIN_RUNS - run.runsThisWeek);
}

/** Une série en cours que la semaine peut encore casser. */
function streakAtRisk(run: RunState): boolean {
  return run.streakWeeks > 0 && runsMissingThisWeek(run) > 0;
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
}): CampMessage {
  const { drops, claimable, sieges, active, activeName, run } = state;
  if (drops > 0) {
    return {
      text:
        drops > 1
          ? `${drops} créatures sauvages vous ont suivi !`
          : 'Une créature sauvage vous a suivi !',
      hint: 'Touchez pour l’affronter',
      target: 'drops',
    };
  }
  if (active?.evolution.canEvolve) {
    return {
      text: `${activeName} est prête à évoluer !`,
      hint: 'Touchez pour ouvrir sa fiche',
      target: 'creature',
    };
  }
  if (claimable > 0) {
    return {
      text:
        claimable > 1
          ? `${claimable} récompenses vous attendent !`
          : 'Une récompense vous attend !',
      hint: 'Touchez pour voir vos quêtes',
      target: 'missions',
    };
  }
  if (sieges > 0) {
    return {
      text: sieges > 1 ? `${sieges} sièges à jouer.` : 'Un siège vous attend.',
      hint: 'Touchez pour le lancer',
      target: 'sieges',
    };
  }
  if (run && streakAtRisk(run)) {
    const missing = runsMissingThisWeek(run);
    return {
      text:
        missing > 1
          ? `Encore ${missing} sorties cette semaine pour garder votre série !`
          : 'Plus qu’une sortie cette semaine pour garder votre série !',
      hint: 'Touchez pour courir',
      target: 'run',
    };
  }
  if (!active) {
    return {
      text: 'Choisissez une créature active pour partir courir.',
      hint: null,
      target: null,
    };
  }
  if (run?.totals.activities === 0) {
    return {
      text: `${activeName} grandit à chaque mètre couru. On y va ?`,
      hint: 'Touchez pour votre première sortie',
      target: 'run',
    };
  }
  const left = metersToNextLevel(active);
  if (left === null) {
    return { text: `${activeName} est au sommet de sa forme.`, hint: null, target: null };
  }
  return {
    text: `Encore ${formatDistance(left)} avant le niveau ${active.level + 1}.`,
    hint: null,
    target: null,
  };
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
  const rest = restBonusPercent(run.restDays);

  if (run.totals.activities === 0) {
    return {
      title: 'Votre première sortie',
      lines: [
        active
          ? `${activeName} gagne 1 XP par mètre couru.`
          : 'Votre créature active gagne 1 XP par mètre couru.',
        'Une créature sauvage peut vous suivre dès 1 km.',
        ...(rest > 0 ? [`Bonus de repos : +${rest} % d’XP.`] : []),
      ].slice(0, MAX_PERK_LINES),
    };
  }

  const lines: string[] = [];
  const missing = runsMissingThisWeek(run);
  if (missing > 0 && run.streakWeeks > 0) {
    const runs = missing > 1 ? `${missing} sorties` : '1 sortie';
    lines.push(`Encore ${runs} pour garder votre série de ${weeksText(run.streakWeeks)}.`);
  } else if (missing > 0) {
    lines.push(
      missing > 1
        ? `${missing} sorties cette semaine lancent une série : plus de rencontres.`
        : 'Encore 1 sortie cette semaine pour lancer une série : plus de rencontres.',
    );
  }
  const left = active ? metersToNextLevel(active) : null;
  if (active && left !== null) {
    lines.push(`${activeName} : niveau ${active.level + 1} dans ${formatDistance(left)}.`);
  }
  if (rest > 0) lines.push(`Bonus de repos : +${rest} % d’XP.`);
  if (runMissions > 0) {
    lines.push(
      runMissions > 1 ? `${runMissions} quêtes avancent en courant.` : '1 quête avance en courant.',
    );
  }
  if (lines.length === 0) lines.push('Chaque mètre couru fait progresser votre équipe.');
  return { title: 'Prochaine sortie', lines: lines.slice(0, MAX_PERK_LINES) };
}

function weeksText(weeks: number): string {
  return weeks > 1 ? `${formatNumber(weeks)} semaines` : '1 semaine';
}

/** Raccourci « Série » : semaines de série, et ce qui manque cette semaine. */
export function streakLabel(run: RunState): string {
  const missing = runsMissingThisWeek(run);
  const base =
    run.streakWeeks > 0 ? `Série de ${weeksText(run.streakWeeks)}` : 'Aucune série en cours';
  if (missing === 0) return `${base}, semaine validée`;
  return missing > 1
    ? `${base}, ${missing} sorties à faire cette semaine`
    : `${base}, 1 sortie à faire cette semaine`;
}

/** XP gagnée en courant : 1 XP par mètre, pour comparer à l'XP du jour sans courir. */
export const RUN_XP_EXAMPLE = `En courant : 1 XP par mètre, soit ${formatNumber(5000)} XP pour 5 km.`;
