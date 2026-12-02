import * as Haptics from 'expo-haptics';

/** Récompense reçue (quête, coffre, boss, rente, saison) : le même retour partout. */
export function rewardHaptic(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}
