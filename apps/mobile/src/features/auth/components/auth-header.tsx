import { STARTER_IDS } from '@runmon/game-core';
import { View } from 'react-native';
import { CreatureAvatar } from '@/shared/components/creature-avatar';

/** Les trois starters en tête des formulaires : on reste dans le monde du jeu. */
export function AuthHeader() {
  return (
    <View
      className="flex-row items-end gap-1"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {STARTER_IDS.map((id) => (
        <CreatureAvatar key={id} speciesId={id} size={64} />
      ))}
    </View>
  );
}
