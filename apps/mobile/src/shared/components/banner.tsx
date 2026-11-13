import { Text, View } from 'react-native';
import { cn } from '@/shared/lib/utils';

/** Message d'erreur ou de confirmation, annoncé par les lecteurs d'écran. */
export function Banner({ tone, message }: { tone: 'error' | 'success'; message: string }) {
  const error = tone === 'error';
  return (
    <View
      accessibilityRole={error ? 'alert' : 'text'}
      accessibilityLiveRegion="polite"
      className={cn(
        'bg-card rounded-lg border p-3',
        error ? 'border-destructive' : 'border-success',
      )}
    >
      <Text className={error ? 'text-destructive' : 'text-success'}>{message}</Text>
    </View>
  );
}
