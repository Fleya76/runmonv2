import type { Assault, Rent, Siege, TerritoryCell, Zone } from '@runmon/contracts';
import { pick } from '../../shared/i18n/messages';
import { formatTimeLeft } from '../../shared/lib/format';
import { territoryMessages } from './i18n';
import { PILOT_CITY } from './map-geometry';

/**
 * Pourquoi un assaut à distance n'est pas possible contre cette zone, en clair ;
 * `null` s'il l'est. `assaultsLeft` : `null` tant que le quota n'est pas connu.
 */
export function assaultBlocker(
  cell: Pick<TerritoryCell, 'zoneId' | 'shielded' | 'defended' | 'garrison'>,
  assaultsLeft: number | null,
): string | null {
  const t = pick(territoryMessages).blocker;
  if (!cell.zoneId) return t.noZone;
  if (cell.shielded) return t.shielded;
  if (!cell.defended) return t.undefended;
  if (cell.garrison === 0) return t.fallen;
  if (assaultsLeft === 0) return t.quota;
  return null;
}

/** Assauts à distance encore possibles aujourd'hui ; `null` si le quota est inconnu ou épuisé. */
export function assaultsLeftText(assaultsLeft: number | null): string | null {
  if (assaultsLeft === null || assaultsLeft <= 0) return null;
  return pick(territoryMessages).assaultsLeft(assaultsLeft);
}

/** État de la garnison d'une de ses zones. */
export function garrisonText(zone: Pick<Zone, 'garrison' | 'vulnerable'>): string {
  const t = pick(territoryMessages);
  const base = t.garrison(zone.garrison.current, zone.garrison.max);
  return zone.vulnerable ? t.vulnerable(base) : base;
}

export function rentText(rent: Rent): string {
  const t = pick(territoryMessages);
  if (rent.cells === 0) return t.noRent;
  const cells = t.cells(rent.cells);
  return rent.claimedToday ? t.rentClaimed(cells) : t.rentToday(rent.amount, cells);
}

/** Ce que le joueur doit retenir d'un assaut, selon son rôle et l'issue. */
export function assaultSummary(assault: Assault): string {
  const t = pick(territoryMessages).assault;
  if (assault.result === null) {
    return assault.role === 'attacker' ? t.ongoing : t.underAttack;
  }
  if (assault.role === 'attacker') {
    return assault.result === 'won' ? t.won(assault.damage) : t.repelled;
  }
  return assault.result === 'won' ? t.defended : t.lost(assault.damage);
}

/**
 * Bandeau de la carte : pourquoi rien ne s'affiche, ou comment commencer. Une
 * carte vide n'est pas une erreur : c'est l'endroit où prendre sa première zone.
 */
export function mapNotice(state: {
  zoomedOut: boolean;
  error: boolean;
  /** Premier chargement des cellules : une carte vide ne veut pas encore dire « personne ici ». */
  loading: boolean;
  /** Carte hors de la zone pilote de la bêta : les territoires ne s'y jouent pas. */
  outsidePilot: boolean;
  truncated: boolean;
  empty: boolean;
}): string | null {
  const t = pick(territoryMessages).notice;
  if (state.zoomedOut) return t.zoomedOut;
  if (state.error) return t.error;
  if (state.loading) return t.loading;
  if (state.outsidePilot) return t.outsidePilot(PILOT_CITY.name);
  if (state.truncated) return t.truncated;
  if (state.empty) return t.empty;
  return null;
}

/** Ce que le joueur doit savoir d'un siège, selon son rôle et l'issue. */
export function siegeSummary(siege: Siege): string {
  const all = pick(territoryMessages);
  const t = all.siege;
  const stake = all.cells(siege.cellCount);
  if (siege.role === 'attacker') {
    if (siege.status === 'pending') return t.pending(stake, formatTimeLeft(siege.expiresAt));
    return siege.status === 'won' ? t.won(stake) : t.lost;
  }
  if (siege.status === 'pending') return t.underSiege(stake);
  return siege.status === 'won' ? t.zoneLost(stake, siege.cellCount) : t.defended;
}
