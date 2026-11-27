import { cva, type VariantProps } from 'class-variance-authority';
import { View } from 'react-native';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { cn } from '@/shared/lib/utils';

/** Remplissage par rôle, avec un reflet clair en haut (docs/design § 6.1, `StatBar`). */
const fillVariants = cva('h-full border-t-2', {
  variants: {
    tone: {
      primary: 'bg-ember border-ember-light',
      xp: 'bg-sky border-sky-light',
      hp: 'bg-leaf border-leaf-light',
      reward: 'bg-gold border-gold-light',
      danger: 'bg-ruby border-ruby-light',
    },
  },
  defaultVariants: { tone: 'primary' },
});

/** Crans de la barre : un tous les 10 %. */
const NOTCHES = Array.from({ length: 9 }, (_, index) => (index + 1) * 10);

/**
 * Barre de progression Pixel Art accessible, découpée en crans. La largeur du
 * remplissage et la position des crans sont les seules valeurs calculées : elles
 * passent par `style`, faute de classe équivalente.
 */
export function ProgressBar({
  value,
  label,
  className,
  tone,
}: VariantProps<typeof fillVariants> & {
  /** Entre 0 et 1. */
  value: number;
  label: string;
  className?: string;
}) {
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <PixelFrame
      variant="inset"
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      className={className}
      contentClassName="h-3.5 overflow-hidden"
    >
      <View className={cn(fillVariants({ tone }))} style={{ width: `${clamped * 100}%` }} />
      {NOTCHES.map((left) => (
        <View
          key={left}
          pointerEvents="none"
          className="bg-night-950/50 absolute bottom-0 top-0 w-0.5"
          style={{ left: `${left}%` }}
        />
      ))}
    </PixelFrame>
  );
}
