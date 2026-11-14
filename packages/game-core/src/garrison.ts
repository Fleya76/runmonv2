import { RULES } from './rules.js';

const G = RULES.territory.garrison;
const DAY_MS = 24 * 3600 * 1000;

/**
 * Une zone que son propriétaire n'a pas parcourue depuis 7 jours est vulnérable :
 * sa garnison ne remonte plus qu'à la moitié (ADR 0017). On ne tient que ce qu'on court.
 */
export function isVulnerable(lastVisitMs: number, nowMs: number): boolean {
  return nowMs - lastVisitMs > G.vulnerableAfterDays * DAY_MS;
}

export function garrisonMax(lastVisitMs: number, nowMs: number): number {
  return isVulnerable(lastVisitMs, nowMs) ? Math.floor(G.max * G.vulnerableShare) : G.max;
}

/**
 * Garnison actuelle d'une zone : la valeur stockée, remontée de 25 points par
 * jour depuis sa dernière mise à jour, plafonnée selon que la zone est entretenue.
 */
export function garrisonNow(zone: {
  garrison: number;
  garrisonAtMs: number;
  lastVisitMs: number;
  nowMs: number;
}): number {
  const days = Math.max(0, zone.nowMs - zone.garrisonAtMs) / DAY_MS;
  const regenerated = zone.garrison + Math.floor(days * G.regenPerDay);
  return Math.max(0, Math.min(garrisonMax(zone.lastVisitMs, zone.nowMs), regenerated));
}

/**
 * Points retirés par un assaut à distance gagné : jamais plus que la garnison
 * restante, ni que ce qu'une zone peut encore perdre à distance aujourd'hui.
 */
export function assaultDamage(garrison: number, lostToRemoteToday: number): number {
  const leftToday = Math.max(0, G.remoteDailyCap - lostToRemoteToday);
  return Math.max(0, Math.min(G.assaultDamage, garrison, leftToday));
}

/**
 * Rente quotidienne en Foulées : elle croît comme la racine du nombre de
 * cellules, pour que 400 cellules rapportent 2 fois plus que 100, pas 4 fois.
 */
export function rentFor(cells: number): number {
  return cells <= 0 ? 0 : Math.floor(RULES.territory.rentPerSqrtCell * Math.sqrt(cells));
}
