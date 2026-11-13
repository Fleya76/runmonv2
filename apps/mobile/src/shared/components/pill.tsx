import { View } from 'react-native';
import { Text } from '@/shared/components/ui/text';
import { cn } from '@/shared/lib/utils';

/** Petite étiquette (type, rareté, statut). */
export function Pill({ label, tone = 'muted' }: { label: string; tone?: 'muted' | 'primary' }) {
  return (
    <View
      className={cn('rounded-full px-3 py-1', tone === 'primary' ? 'bg-primary' : 'bg-secondary')}
    >
      <Text
        className={cn(
          'text-xs font-medium',
          tone === 'primary' ? 'text-primary-foreground' : 'text-secondary-foreground',
        )}
      >
        {label}
      </Text>
    </View>
  );
}
