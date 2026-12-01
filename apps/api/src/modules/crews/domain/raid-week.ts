import { weekIndex } from '@runmon/game-core';

const WEEK_MS = 7 * 24 * 3600 * 1000;
/** Le 5 janvier 1970 était un lundi : origine des semaines (voir `weekIndex`). */
const MONDAY_EPOCH_MS = 4 * 24 * 3600 * 1000;

/** Semaine du boss d'équipe qui contient `now` : du lundi 0 h (UTC) au lundi suivant. */
export function raidWeek(now: Date): { index: number; start: Date; end: Date } {
  const index = weekIndex(now.getTime());
  const start = new Date(MONDAY_EPOCH_MS + index * WEEK_MS);
  return { index, start, end: new Date(start.getTime() + WEEK_MS) };
}

/**
 * Le boss vient-il de tomber ? Vrai seulement si cette contribution fait passer
 * l'équipe sous la barre des PV : une notification par semaine, pas une par sortie.
 */
export function raidJustDefeated(input: { before: number; after: number; hp: number }): boolean {
  return input.before < input.hp && input.after >= input.hp;
}
