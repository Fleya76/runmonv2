import type { ReactNode } from 'react';
import { Pressable } from 'react-native';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Text } from '@/shared/components/ui/text';
import { cn } from '@/shared/lib/utils';

/** Puce de filtre ou de tri (radio), avec une icône ou son libellé. */
export function FilterChip({
  label,
  selected,
  onPress,
  children,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  children?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      className="active:opacity-80"
    >
      <PixelFrame
        variant="panel"
        ring={selected ? 'ember' : 'none'}
        contentClassName={cn(
          'min-h-11 min-w-11 flex-row items-center justify-center gap-1 px-2',
          selected && 'bg-night-600',
        )}
      >
        {children ?? (
          <Text variant="small" className="text-paper">
            {label}
          </Text>
        )}
      </PixelFrame>
    </Pressable>
  );
}
