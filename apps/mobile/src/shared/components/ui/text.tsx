import { hasPixelFont, PIXEL_MAX_FONT_SCALE } from '@/shared/lib/pixel-font';
import { cn } from '@/shared/lib/utils';
import { Slot } from '@rn-primitives/slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { Platform, Text as RNText, type Role } from 'react-native';

const textVariants = cva(
  cn(
    'text-foreground text-base',
    Platform.select({
      web: 'select-text',
    }),
  ),
  {
    variants: {
      variant: {
        default: '',
        // Titres, étiquettes et chiffres : police pixel (une famille par graisse, pas de `font-bold`).
        display: 'font-pixel-bold text-2xl text-paper',
        h1: 'font-pixel-bold text-2xl text-paper',
        h2: 'font-pixel-bold text-xl text-paper',
        h3: 'font-pixel-semibold text-xl text-paper',
        h4: 'font-pixel-semibold text-lg text-paper',
        large: 'font-pixel-semibold text-lg',
        label: 'font-pixel-semibold text-base',
        number: 'font-pixel text-lg',
        /** Étiquette courte en capitales (« NIV. », « RARE ») : deux mots au plus. */
        micro: 'font-micro text-xs uppercase text-night-400',
        small: 'font-pixel text-sm',
        /**
         * Chiffre lu en mouvement (sortie en cours, ADR 0036) : police système grasse,
         * chiffres à chasse fixe qui ne dansent pas, sans plafond d'agrandissement.
         */
        stat: 'font-bold tabular-nums text-paper text-3xl',
        // Texte courant : police système, lisible et sans plafond de taille.
        p: 'mt-3 leading-7',
        blockquote: 'border-night-600 mt-4 border-l-2 pl-3 italic',
        code: 'bg-muted relative px-[0.3rem] py-[0.2rem] font-mono text-sm',
        lead: 'text-muted-foreground text-xl',
        muted: 'text-muted-foreground text-sm',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

type TextVariantProps = VariantProps<typeof textVariants>;

type TextVariant = NonNullable<TextVariantProps['variant']>;

const ROLE: Partial<Record<TextVariant, Role>> = {
  display: 'heading',
  h1: 'heading',
  h2: 'heading',
  h3: 'heading',
  h4: 'heading',
  blockquote: Platform.select({ web: 'blockquote' as Role }),
  code: Platform.select({ web: 'code' as Role }),
};

/** Variantes en police pixel : leur agrandissement est plafonné pour garder la mise en page. */
const PIXEL_VARIANTS = new Set<TextVariant>([
  'display',
  'h1',
  'h2',
  'h3',
  'h4',
  'large',
  'label',
  'number',
  'micro',
  'small',
]);

const ARIA_LEVEL: Partial<Record<TextVariant, string>> = {
  h1: '1',
  h2: '2',
  h3: '3',
  h4: '4',
};

const TextClassContext = React.createContext<string | undefined>(undefined);

function Text({
  className,
  asChild = false,
  variant = 'default',
  ...props
}: React.ComponentProps<typeof RNText> &
  React.RefAttributes<typeof RNText> &
  TextVariantProps & {
    asChild?: boolean;
  }) {
  const textClass = React.useContext(TextClassContext);
  const Component = asChild ? Slot : RNText;
  const classes = cn(textVariants({ variant }), textClass, className);
  // Police pixel, par variante ou par classe (boutons, `font-pixel-bold` posé à la main) :
  // agrandissement plafonné (DA § 2.3). Le texte courant, en police système, n'a pas de plafond.
  const pixel = (variant && PIXEL_VARIANTS.has(variant)) || hasPixelFont(classes);
  return (
    <Component
      className={classes}
      role={variant ? ROLE[variant] : undefined}
      aria-level={variant ? ARIA_LEVEL[variant] : undefined}
      maxFontSizeMultiplier={pixel ? PIXEL_MAX_FONT_SCALE : undefined}
      {...props}
    />
  );
}

export { PIXEL_MAX_FONT_SCALE, Text, TextClassContext };
