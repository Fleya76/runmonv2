import type { NoticeKind } from './notices.js';

/**
 * Notifications de conflit (ADR 0035) : ce qu'un autre joueur fait à vos zones
 * ou à votre équipe de défense. Ce sont les seules qui peuvent tomber à toute
 * heure et en série : elles attendent les heures calmes et se regroupent.
 */
export const CONFLICT_KINDS = [
  'duel-defense',
  'garrison-hit',
  'territory-lost',
  'siege-held',
] as const satisfies readonly NoticeKind[];

type ConflictKind = (typeof CONFLICT_KINDS)[number];

/**
 * Genres retenus pendant les heures calmes : les conflits, et les nouvelles qui
 * ne répondent pas à une action du joueur (boss vaincu, défi d'un coéquipier).
 * Elles partent au matin, une par une : ce ne sont pas des alertes à résumer.
 * Un import Strava, que le joueur vient de lancer, part tout de suite.
 */
export const NIGHT_HELD_KINDS = [
  ...CONFLICT_KINDS,
  'crew-raid-done',
  'friendly-challenge',
] as const satisfies readonly NoticeKind[];

/** Au-delà, sur 24 h glissantes, les alertes de conflit attendent et se regroupent. */
export const CONFLICT_DAILY_CAP = 3;

/** Heures calmes, heure de Paris (le fuseau du joueur n'est pas connu) : de 21 h à 8 h. */
const QUIET_FROM_HOUR = 21;
const QUIET_UNTIL_HOUR = 8;

const parisHour = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Paris',
  hour: 'numeric',
  hourCycle: 'h23',
});

export function isConflictKind(kind: string): kind is ConflictKind {
  return (CONFLICT_KINDS as readonly string[]).includes(kind);
}

export function isQuietHour(now: Date): boolean {
  const hour = Number(parisHour.formatToParts(now).find((part) => part.type === 'hour')?.value);
  return hour >= QUIET_FROM_HOUR || hour < QUIET_UNTIL_HOUR;
}

const LABELS: Record<ConflictKind, [one: string, many: string]> = {
  'duel-defense': ['défense en ligue', 'défenses en ligue'],
  'garrison-hit': ['zone attaquée', 'zones attaquées'],
  'territory-lost': ['zone perdue', 'zones perdues'],
  'siege-held': ['siège repoussé', 'sièges repoussés'],
};

/**
 * Une seule notification pour plusieurs alertes de conflit en attente : ce qui
 * s'est passé, compté par genre, et l'écran le plus utile pour y répondre.
 */
export function conflictDigest(kinds: readonly ConflictKind[]): {
  title: string;
  body: string;
  url: string;
} {
  const counts = new Map<ConflictKind, number>();
  for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const parts = CONFLICT_KINDS.filter((kind) => counts.has(kind)).map((kind) => {
    const count = counts.get(kind) ?? 0;
    const [one, many] = LABELS[kind];
    return `${count} ${count > 1 ? many : one}`;
  });
  const territory = kinds.some((kind) => kind !== 'duel-defense');
  return {
    title: 'Pendant votre absence',
    body: `${parts.join(', ')}.`,
    url: territory ? '/zones' : '/league',
  };
}
