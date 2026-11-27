import { View } from 'react-native';
import { GameIcon } from '@/shared/components/game-icon';
import { Text } from '@/shared/components/ui/text';
import type { PixelIconName } from '@/shared/lib/pixel-art';

/** Ressource du joueur (Foulées, Essences…) : icône et nombre, lus d'un coup d'œil. */
export function ResourceChip({
  icon,
  value,
  label,
}: {
  icon: PixelIconName;
  value: string;
  /** Lu par les lecteurs d'écran, ex. « 1 240 Foulées ». */
  label: string;
}) {
  return (
    <View
      accessible
      accessibilityLabel={label}
      className="bg-night-800 border-night-950 h-9 flex-row items-center gap-1.5 border-2 pl-1 pr-2.5"
    >
      <GameIcon name={icon} size={24} />
      <Text variant="number" className="text-paper text-base">
        {value}
      </Text>
    </View>
  );
}
