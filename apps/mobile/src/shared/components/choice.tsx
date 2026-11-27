import { Pressable } from 'react-native';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Text } from '@/shared/components/ui/text';
import { cn } from '@/shared/lib/utils';

/**
 * Option d'une liste de choix : `radio` quand une seule est possible, `checkbox`
 * quand on peut en cocher plusieurs. À placer dans une vue `radiogroup` ou `list`.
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
  role?: 'radio' | 'checkbox';
  disabled?: boolean;
}) {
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
        contentClassName="min-h-10 justify-center px-3 py-2"
      >
        <Text variant="label">{label}</Text>
        {detail ? <Text variant="muted">{detail}</Text> : null}
      </PixelFrame>
    </Pressable>
  );
}
