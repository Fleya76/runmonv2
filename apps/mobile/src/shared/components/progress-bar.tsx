import { View } from 'react-native';
import { cn } from '@/shared/lib/utils';

/**
 * Barre de progression accessible. La largeur du remplissage est la seule
 * valeur calculée : elle passe par `style`, faute de classe équivalente.
 */
export function ProgressBar({
  value,
  label,
  className,
}: {
  /** Entre 0 et 1. */
  value: number;
  label: string;
  className?: string;
}) {
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      className={cn('bg-muted h-2 overflow-hidden rounded-full', className)}
    >
      <View className="bg-primary h-full rounded-full" style={{ width: `${clamped * 100}%` }} />
    </View>
  );
}
