import type { Assault, Rent, TerritoryCell, Zone } from '@runmon/contracts';

/**
 * Pourquoi un assaut à distance n'est pas possible contre cette zone, en clair ;
 * `null` s'il l'est. `assaultsLeft` : `null` tant que le quota n'est pas connu.
 */
export function assaultBlocker(
  cell: Pick<TerritoryCell, 'zoneId' | 'shielded' | 'defended' | 'garrison'>,
  assaultsLeft: number | null,
): string | null {
  if (!cell.zoneId) return 'Cette cellule n’appartient à aucune zone.';
  if (cell.shielded) return 'Zone protégée par un bouclier : revenez plus tard.';
  if (!cell.defended) {
    return 'Zone sans défenseur : traversez-la en courant pour la prendre, sans combat.';
  }
  if (cell.garrison === 0) {
    return 'Garnison tombée : traversez la zone en courant pour la prendre, sans siège.';
  }
  if (assaultsLeft === 0) return 'Vous avez utilisé vos 3 assauts du jour.';
  return null;
}

/** État de la garnison d'une de ses zones. */
export function garrisonText(zone: Pick<Zone, 'garrison' | 'vulnerable'>): string {
  const base = `Garnison ${zone.garrison.current} / ${zone.garrison.max}`;
  return zone.vulnerable ? `${base} · vulnérable : repassez-y en courant pour la renforcer` : base;
}

export function rentText(rent: Rent): string {
  if (rent.cells === 0) return 'Aucune cellule : pas encore de rente.';
  const cells = rent.cells > 1 ? `${rent.cells} cellules` : '1 cellule';
  return rent.claimedToday
    ? `Rente du jour collectée (${cells}).`
    : `Rente du jour : ${rent.amount} Foulées pour ${cells}.`;
}

/** Ce que le joueur doit retenir d'un assaut, selon son rôle et l'issue. */
export function assaultSummary(assault: Assault): string {
  if (assault.result === null) {
    return assault.role === 'attacker'
      ? 'Assaut en cours.'
      : 'Une de vos zones subit un assaut à distance.';
  }
  if (assault.role === 'attacker') {
    return assault.result === 'won'
      ? `Assaut réussi : garnison −${assault.damage}.`
      : 'Assaut repoussé : la garnison tient.';
  }
  return assault.result === 'won'
    ? 'Assaut repoussé par votre défenseur.'
    : `Votre zone a perdu ${assault.damage} points de garnison.`;
}

/**
 * Bandeau de la carte : pourquoi rien ne s'affiche, ou comment commencer. Une
 * carte vide n'est pas une erreur : c'est l'endroit où prendre sa première zone.
 */
export function mapNotice(state: {
  zoomedOut: boolean;
  error: boolean;
  truncated: boolean;
  empty: boolean;
}): string | null {
  if (state.zoomedOut) return 'Zoomez pour voir les territoires.';
  if (state.error) return 'Territoires indisponibles pour le moment.';
  if (state.truncated) return 'Trop de cellules ici : zoomez pour tout voir.';
  if (state.empty) {
    return 'Aucune zone dans ce coin : courez au moins 150 m dans un hexagone pour prendre la première.';
  }
  return null;
}
