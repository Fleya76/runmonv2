/**
 * Notifications refusées au niveau du téléphone : les catégories du jeu ne
 * servent plus à rien tant que le joueur ne les rouvre pas dans les réglages.
 * « Pas encore demandé » n'est pas un refus : l'app demandera à la prochaine session.
 */
export function isPushBlocked(permission: { status: string; granted: boolean }): boolean {
  return !permission.granted && permission.status === 'denied';
}
