import type { NotificationCategory } from '@runmon/contracts';
import { ELEMENT_LABELS, type ElementType } from '@runmon/game-core';
/**
 * Notifications push du jeu (ADR 0022) : ce qui arrive au joueur pendant qu'il
 * n'a pas l'app ouverte, avec de quoi y répondre. Fonctions pures : le texte
 * et le délai entre deux envois du même genre sont décidés ici.
 */
export interface Notice {
  kind: NoticeKind;
  /** Un événement rejoué ne notifie qu'une fois. */
  dedupeKey: string;
  title: string;
  body: string;
  /** Écran à ouvrir au toucher (chemin Expo Router). */
  url: string;
  /** Pas d'autre notification du même genre pendant ce délai (anti-spam). */
  cooldownMs: number;
}

export type NoticeKind =
  | 'duel-defense'
  | 'friendly-challenge'
  | 'territory-lost'
  | 'siege-held'
  | 'garrison-hit'
  | 'crew-excluded'
  | 'crew-raid-done'
  | 'strava-import'
  | 'streak-reminder'
  | 'rest-reminder';

/** Catégorie que le joueur peut couper (ADR 0033), pour chaque genre de notification. */
export const NOTICE_CATEGORY: Record<NoticeKind, NotificationCategory> = {
  'duel-defense': 'battles',
  'friendly-challenge': 'battles',
  'territory-lost': 'territory',
  'siege-held': 'territory',
  'garrison-hit': 'territory',
  'crew-excluded': 'crew',
  'crew-raid-done': 'crew',
  'strava-import': 'imports',
  'streak-reminder': 'reminders',
  'rest-reminder': 'reminders',
};

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
/** Un joueur populaire en ligue peut être attaqué souvent : une notification toutes les 3 h. */
const DEFENSE_COOLDOWN = 3 * HOUR;

function signed(points: number): string {
  return points >= 0 ? `+${points}` : `−${-points}`;
}

function cellsText(count: number): string {
  return count > 1 ? `${count} cellules` : 'une cellule';
}

export const notices = {
  /** Un duel classé contre l'équipe de défense du joueur est terminé. */
  duelDefense(input: {
    duelId: string;
    battleId: string;
    attackerName: string;
    held: boolean;
    ratingDelta: number;
    /** Défense perdue : délai de revanche, ou `null` s'il n'y en a pas (revanche d'une revanche). */
    revengeHours: number | null;
  }): Notice {
    const points = `${signed(input.ratingDelta)} points`;
    const revenge = !input.held && input.revengeHours !== null;
    return {
      kind: 'duel-defense',
      dedupeKey: `duel:${input.duelId}:defense`,
      title: input.held ? 'Votre défense a tenu' : 'Votre défense est tombée',
      body: input.held
        ? `${input.attackerName} a perdu contre votre équipe (${points}).`
        : revenge
          ? `${input.attackerName} a battu votre équipe (${points}). Revanche possible pendant ${input.revengeHours} h.`
          : `${input.attackerName} a battu votre équipe (${points}). Revoyez le combat.`,
      // La revanche se lance depuis l'historique des duels.
      url: revenge ? '/league' : `/battle/${input.battleId}`,
      cooldownMs: DEFENSE_COOLDOWN,
    };
  },

  /** Un membre de son équipe vient de le défier (hors classement). */
  friendlyChallenge(input: {
    duelId: string;
    battleId: string;
    challengerName: string;
    held: boolean;
  }): Notice {
    return {
      kind: 'friendly-challenge',
      dedupeKey: `duel:${input.duelId}:challenge`,
      title: `${input.challengerName} vous a défié`,
      body: input.held
        ? 'Votre équipe a gagné. À votre tour de le défier ?'
        : 'Votre équipe a perdu. Prenez votre revanche !',
      url: `/battle/${input.battleId}`,
      cooldownMs: 0,
    };
  },

  /** Des cellules du joueur ont été prises (course d'un rival ou siège perdu). */
  territoryLost(input: { eventKey: string; cells: number }): Notice {
    return {
      kind: 'territory-lost',
      dedupeKey: `${input.eventKey}:territory-lost`,
      title: 'Territoire perdu',
      body: `Un rival vous a pris ${cellsText(input.cells)}. Repassez-y en courant pour les reprendre.`,
      url: '/zones',
      cooldownMs: DEFENSE_COOLDOWN,
    };
  },

  /** Sa zone a repoussé un siège : elle gagne un bouclier. */
  siegeHeld(input: { siegeId: string; battleId: string | null; shieldHours: number }): Notice {
    return {
      kind: 'siege-held',
      dedupeKey: `siege:${input.siegeId}:held`,
      title: 'Siège repoussé',
      body: `Votre zone a tenu. Elle est protégée ${input.shieldHours} h.`,
      // Sans combat (l'attaquant n'avait plus de créature), rien à revoir.
      url: input.battleId ? `/battle/${input.battleId}` : '/zones',
      cooldownMs: DEFENSE_COOLDOWN,
    };
  },

  /** Un assaut à distance a entamé la garnison d'une de ses zones. */
  garrisonHit(input: { assaultId: string; garrison: number; max: number }): Notice {
    return {
      kind: 'garrison-hit',
      dedupeKey: `assault:${input.assaultId}:garrison`,
      title: 'Votre zone est attaquée',
      body:
        input.garrison === 0
          ? 'La garnison est tombée : un rival peut prendre la zone en courant. Passez-y vite !'
          : `Garnison à ${input.garrison}/${input.max}. Passez-y en courant pour la remettre au maximum.`,
      url: '/zones',
      cooldownMs: DEFENSE_COOLDOWN,
    };
  },

  /** Le responsable de son équipe l'a exclu. */
  crewExcluded(input: { crewId: string; crewName: string; at: Date }): Notice {
    return {
      kind: 'crew-excluded',
      dedupeKey: `crew:${input.crewId}:excluded:${input.at.toISOString()}`,
      title: 'Vous avez quitté votre équipe',
      body: `Le responsable de ${input.crewName} vous a exclu. Rejoignez une autre équipe pour continuer les raids.`,
      url: '/crew',
      cooldownMs: 0,
    };
  },

  /**
   * Le boss de la semaine vient de tomber : chaque membre a une récompense à
   * prendre. Une fois par membre, par équipe et par semaine : la clé de
   * déduplication est unique dans toute la table, elle porte donc le joueur.
   */
  crewRaidDone(input: {
    playerId: string;
    crewId: string;
    crewName: string;
    week: number;
    bossType: ElementType;
  }): Notice {
    return {
      kind: 'crew-raid-done',
      dedupeKey: `crew:${input.crewId}:raid:${input.week}:${input.playerId}`,
      title: 'Boss vaincu !',
      body: `${input.crewName} a battu le boss de type ${ELEMENT_LABELS[input.bossType]}. Votre récompense vous attend.`,
      url: '/crew',
      cooldownMs: 0,
    };
  },

  /**
   * Rappel du samedi (ADR 0033) : la série tient si la semaine compte encore 2 sorties.
   * Une fois par semaine au plus.
   */
  streakAtRisk(input: {
    playerId: string;
    week: number;
    streakWeeks: number;
    missing: number;
  }): Notice {
    const weeks = input.streakWeeks > 1 ? `${input.streakWeeks} semaines` : 'une semaine';
    return {
      kind: 'streak-reminder',
      dedupeKey: `reminder:streak:${input.playerId}:${input.week}`,
      title: 'Votre série est en jeu',
      body:
        input.missing > 1
          ? `Encore ${input.missing} sorties d’ici dimanche pour garder votre série de ${weeks}.`
          : `Une sortie d’ici dimanche suffit pour garder votre série de ${weeks}.`,
      url: '/run',
      cooldownMs: 6 * DAY,
    };
  },

  /**
   * Créature reposée (ADR 0033) : le bonus de repos est à son maximum. Une fois par
   * période de repos (clé : la dernière sortie), deux jours d'écart au moins.
   */
  rested(input: { playerId: string; lastActivityId: string; bonusPercent: number }): Notice {
    return {
      kind: 'rest-reminder',
      dedupeKey: `reminder:rested:${input.playerId}:${input.lastActivityId}`,
      title: 'Votre créature est reposée',
      body: `Le repos a payé : +${input.bonusPercent} % d’XP sur votre prochaine sortie.`,
      url: '/run',
      cooldownMs: 2 * DAY,
    };
  },

  /** Une sortie Strava vient d'être importée (en arrière-plan, par webhook). */
  stravaImported(input: { activityId: string; distanceM: number; xp: number }): Notice {
    const km = (input.distanceM / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
    return {
      kind: 'strava-import',
      dedupeKey: `strava:${input.activityId}:imported`,
      title: 'Sortie Strava importée',
      body: `${km} km : +${input.xp} XP pour vos créatures. Voyez ce qu’elle vous a rapporté.`,
      url: `/activity/${input.activityId}`,
      cooldownMs: 0,
    };
  },
} as const;
