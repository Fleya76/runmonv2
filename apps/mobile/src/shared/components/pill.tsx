import { cva, type VariantProps } from 'class-variance-authority';
import { View } from 'react-native';
import { Text } from '@/shared/components/ui/text';
import { cn } from '@/shared/lib/utils';

const pillVariants = cva('self-start border-2 border-night-950 px-1.5 py-0.5', {
  variants: {
    tone: {
      muted: 'bg-night-700',
      primary: 'bg-ember',
      reward: 'bg-gold',
      success: 'bg-leaf',
      danger: 'bg-ruby',
      /** Raretés : couleur doublée du libellé, jamais seule (daltonisme). */
      common: 'bg-stone',
      rare: 'bg-sky',
      epic: 'bg-violet',
      legendary: 'bg-gold',
    },
  },
  defaultVariants: { tone: 'muted' },
});

export type PillTone = NonNullable<VariantProps<typeof pillVariants>['tone']>;

/** Étiquette Pixel Art (type, rareté, statut) : deux mots au plus, en capitales. */
export function Pill({ label, tone = 'muted' }: { label: string; tone?: PillTone }) {
  return (
    <View className={pillVariants({ tone })}>
      <Text
        variant="micro"
        className={cn('text-xs', tone === 'muted' ? 'text-paper' : 'text-night-950')}
      >
        {label}
      </Text>
    </View>
  );
}
