import { ELEMENT_LABELS, type ElementType } from '@runmon/game-core';
import { View } from 'react-native';
import { GameIcon } from '@/shared/components/game-icon';
import { Text } from '@/shared/components/ui/text';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';

/** Type d'une créature ou d'une capacité : icône et nom (ou icône seule, nom lu à voix haute). */
export function TypeBadge({ type, compact = false }: { type: ElementType; compact?: boolean }) {
  const label = ELEMENT_LABELS[type];
  if (compact) return <GameIcon name={ELEMENT_STYLE[type].icon} size={24} label={label} />;
  return (
    <View className="bg-night-900 border-night-950 flex-row items-center gap-1 self-start border-2 py-0.5 pl-0.5 pr-2">
      <GameIcon name={ELEMENT_STYLE[type].icon} size={24} />
      <Text variant="micro" className="text-paper">
        {label}
      </Text>
    </View>
  );
}
