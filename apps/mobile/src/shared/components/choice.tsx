import { Pressable, View } from 'react-native';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Text } from '@/shared/components/ui/text';
import { commonMessages } from '@/shared/i18n/common';
import { useMessages } from '@/shared/i18n/messages';
import { cn } from '@/shared/lib/utils';

/**
 * Option d'une liste de choix : `radio` quand une seule est possible, `checkbox`
 * quand on peut en cocher plusieurs (dans une vue `radiogroup` ou `list`), `switch`
 * pour un réglage qui s'active ou se coupe (l'état est écrit à droite).
 */
export function Choice({
  label,
  detail,
  selected,
  onPress,
  role = 'radio',
  disabled = false,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  role?: 'radio' | 'checkbox' | 'switch';
  disabled?: boolean;
}) {
  const t = useMessages(commonMessages);
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: selected, disabled }}
      accessibilityHint={detail}
      disabled={disabled}
      onPress={onPress}
      className={cn('active:opacity-80', disabled && 'opacity-50')}
    >
      <PixelFrame
        variant="panel"
        ring={selected ? 'ember' : 'none'}
        contentClassName="min-h-11 flex-row items-center gap-3 px-3 py-2"
      >
        <View className="flex-1 justify-center">
          <Text variant="label">{label}</Text>
          {detail ? <Text variant="muted">{detail}</Text> : null}
        </View>
        {role === 'switch' ? (
          <Text variant="micro" className={selected ? 'text-ember-light' : undefined}>
            {selected ? t.on : t.off}
          </Text>
        ) : null}
      </PixelFrame>
    </Pressable>
  );
}
