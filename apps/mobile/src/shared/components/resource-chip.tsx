import { Pressable, View } from 'react-native';
import { GameIcon } from '@/shared/components/game-icon';
import { Text } from '@/shared/components/ui/text';
import { commonMessages } from '@/shared/i18n/common';
import { useMessages } from '@/shared/i18n/messages';
import type { PixelIconName } from '@/shared/lib/pixel-art';

/**
 * Ressource du joueur (Foulées, Essences…) : icône et nombre, lus d'un coup d'œil.
 * Avec `onPress`, la pastille s'ouvre sur une explication (à quoi sert la ressource).
 */
export function ResourceChip({
  icon,
  value,
  label,
  onPress,
}: {
  icon: PixelIconName;
  value: string;
  /** Lu par les lecteurs d'écran, ex. « 1 240 Foulées ». */
  label: string;
  onPress?: () => void;
}) {
  const t = useMessages(commonMessages);
  const content = (
    <>
      <GameIcon name={icon} size={24} />
      <Text variant="number" className="text-paper text-base">
        {value}
      </Text>
    </>
  );
  const chipClass =
    'bg-night-800 border-night-950 h-9 flex-row items-center gap-1.5 border-2 pl-1 pr-2.5';
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} className={chipClass}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t.resourceHint}
      onPress={onPress}
      // 36 dp de haut + 4 dp de chaque côté : zone tactile de 44 dp sans grossir la pastille.
      hitSlop={4}
      className={`${chipClass} active:opacity-70`}
    >
      {content}
    </Pressable>
  );
}
