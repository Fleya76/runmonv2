import * as Haptics from 'expo-haptics';

/** Récompense reçue (quête, coffre, boss, rente, saison) : le même retour partout. */
export function rewardHaptic(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

/** Flash d'une séquence plein écran (évolution) : un coup lourd, une seule fois. */
export function flashHaptic(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
}
