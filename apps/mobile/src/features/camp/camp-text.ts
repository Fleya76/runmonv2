import type { Creature, Player } from '@runmon/contracts';
import { ACTIVE_WEEK_MIN_RUNS, RULES } from '@runmon/game-core';
import type { DayPhase } from '../../shared/components/camp-backdrop';
import { formatDistance, formatNumber } from '../../shared/lib/format';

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
  if (drops > 0) {
    // Au-delà de 3, un compte précis se lit comme une dette (ADR 0035) : elles attendent.
    if (drops > CALM_DROPS) {
      return {
        text: 'Des créatures sauvages vous attendent au camp, sans se presser.',
        hint: 'Touchez pour voir la plus rare',
        target: 'drops',
      };
    }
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
  // La semaine de repos vient de servir : le dire, une semaine durant (ADR 0035).
  if (run?.restWeekUsed) {
    return {
      text: `Votre série de ${weeksText(run.streakWeeks)} tient : semaine de repos utilisée.`,
      hint: null,
      target: null,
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
  if (!active && loading) {
    return { text: 'Le camp s’éveille…', hint: null, target: null };
  }
  if (!active) {
    return {
      text: 'Choisissez une créature active pour partir courir.',
      hint: 'Touchez pour voir vos créatures',
      target: 'creatures',
    };
  }
  if (run?.totals.activities === 0) {
    return {
      text: `${activeName} grandit à chaque mètre couru. On y va ?`,
      hint: 'Touchez pour votre première sortie',
      target: 'run',
    };
  }
  // Jour de repos (ADR 0035) : le repos se valorise, il ne se rattrape pas.
  if (run && run.restDays > 0 && runsMissingThisWeek(run) === 0) {
    return {
      text: `${activeName} récupère. Prochaine sortie : +${restBonusPercent(run.restDays)} % d’XP.`,
      hint: null,
      target: null,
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
  // Première sortie : seulement l'essentiel, pas encore de bonus de repos ni de série.
  if (run.totals.activities === 0) {
    return {
      title: 'Votre première sortie',
      lines: [
        active
          ? `${activeName} gagne 1 XP par mètre couru.`
          : 'Votre créature active gagne 1 XP par mètre couru.',
        'Une créature sauvage peut vous suivre dès 1 km.',
      ],
    };
  }

  const rest = restBonusPercent(run.restDays);
  const lines: string[] = [];
  const missing = runsMissingThisWeek(run);
  if (missing > 0 && run.streakWeeks > 0 && run.restWeeks > 0) {
    lines.push(
      `Série de ${weeksText(run.streakWeeks)} protégée : une semaine de repos est en réserve.`,
    );
  } else if (missing > 0 && run.streakWeeks > 0) {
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

/** Libellé accessible du raccourci « Quêtes » : les récompenses prêtes, au bon nombre. */
export function questsLabel(claimable: number): string {
  if (claimable <= 0) return 'Quêtes';
  return claimable > 1
    ? `Quêtes, ${formatNumber(claimable)} récompenses à réclamer`
    : 'Quêtes, 1 récompense à réclamer';
}

/** Raccourci « Série » : semaines de série, et ce qui manque cette semaine. */
export function streakLabel(run: RunState): string {
  const missing = runsMissingThisWeek(run);
  const base =
    run.streakWeeks > 0 ? `Série de ${weeksText(run.streakWeeks)}` : 'Aucune série en cours';
  if (missing === 0) return `${base}, semaine validée`;
  if (run.restWeeks > 0 && run.streakWeeks > 0) return `${base}, semaine de repos en réserve`;
  return missing > 1
    ? `${base}, ${missing} sorties à faire cette semaine`
    : `${base}, 1 sortie à faire cette semaine`;
}

/**
 * XP du jour gagnée sans courir (duels, missions, pas), dite comme un fait : pas
 * de plafond affiché ni de barre à remplir chaque jour (ADR 0035).
 */
export function homeXpText(today: number): string {
  return `${formatNumber(today)} XP gagnés aujourd’hui sans courir.`;
}

/** XP gagnée en courant : 1 XP par mètre, pour comparer à l'XP du jour sans courir. */
export const RUN_XP_EXAMPLE = `En courant : 1 XP par mètre, soit ${formatNumber(5000)} XP pour 5 km.`;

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

export const IMPORT_INVITE = {
  title: 'Vous courez déjà avec une montre ?',
  body: `Importez vos sorties des ${RULES.import.maxAgeDays} derniers jours depuis Strava, Apple Santé ou Health Connect : elles comptent tout de suite pour vos créatures.`,
  action: 'Importer mes sorties',
} as const;
