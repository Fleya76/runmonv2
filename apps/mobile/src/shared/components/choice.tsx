import { Pressable } from 'react-native';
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
      className={cn(
        'bg-card active:bg-accent min-h-11 justify-center rounded-lg border-2 px-3 py-2',
        selected ? 'border-primary' : 'border-border',
        disabled && 'opacity-50',
      )}
    >
      <Text className="font-medium">{label}</Text>
      {detail ? <Text variant="muted">{detail}</Text> : null}
    </Pressable>
  );
}
