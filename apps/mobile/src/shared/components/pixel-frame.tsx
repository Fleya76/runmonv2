import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';
import { cn } from '@/shared/lib/utils';

/**
 * Cadre Pixel Art (docs/design/direction-artistique.md § 2.5) : contour sombre de
 * 2 dp aux coins crantés, biseau intérieur, ombre dure optionnelle. Construit en
 * vues (pas d'image 9-slice) : net à toute taille et sans asset.
 *
 * Le contour est fait de quatre bandes qui laissent les coins vides : le cadre
 * prend ainsi la couleur de n'importe quel fond, sans la connaître.
 */
const faceVariants = cva('grow', {
  variants: {
    variant: {
      /** Panneau, liste, fiche. */
      panel: 'bg-night-800 border-l-2 border-t-2 border-night-600',
      /** Parchemin : boîte de dialogue, conseil, récompense. */
      paper: 'bg-paper border-b-4 border-r-2 border-paper-shade',
      /** Creusé : barres, emplacements vides. */
      inset:
        'bg-night-900 border-b-2 border-l-2 border-r-2 border-t-2 border-b-night-700 border-l-night-950 border-r-night-700 border-t-night-950',
      /** Tuile, sans biseau ; à combiner avec `ring`. */
      tile: 'bg-night-700',
    },
    /** Liseré intérieur : sélection (`ember`), raretés (`sky`, `violet`, `gold`). */
    ring: {
      none: '',
      ember: 'border-2 border-ember',
      gold: 'border-2 border-gold',
      sky: 'border-2 border-sky',
      violet: 'border-2 border-violet',
      stone: 'border-2 border-night-600',
    },
  },
  defaultVariants: { variant: 'panel', ring: 'none' },
});

type PixelFrameProps = ViewProps &
  VariantProps<typeof faceVariants> & {
    /** Ombre dure de 4 dp sous le cadre (objet posé, bouton). */
    raised?: boolean;
    /** Couleur du contour (classe `bg-*`), sombre par défaut. */
    outlineClassName?: string;
    /** Classes de la face (fond, espacements intérieurs). `className` place le cadre. */
    contentClassName?: string;
    children?: ReactNode;
  };

export function PixelFrame({
  variant,
  ring,
  raised = false,
  outlineClassName = 'bg-night-950',
  className,
  contentClassName,
  children,
  ...props
}: PixelFrameProps) {
  return (
    <View className={cn('p-0.5', raised && 'mb-1', className)} {...props}>
      <PixelOutline className={outlineClassName} />
      {raised ? (
        <View
          pointerEvents="none"
          className="bg-night-950/70 absolute -bottom-1 left-0.5 right-0.5 h-1"
        />
      ) : null}
      <View className={cn(faceVariants({ variant, ring }), contentClassName)}>{children}</View>
    </View>
  );
}

/** Les quatre bandes du contour, coins exclus. À placer dans une vue `p-0.5`. */
export function PixelOutline({ className }: { className: string }) {
  return (
    <>
      <View
        pointerEvents="none"
        className={cn('absolute left-0.5 right-0.5 top-0 h-0.5', className)}
      />
      <View
        pointerEvents="none"
        className={cn('absolute bottom-0 left-0.5 right-0.5 h-0.5', className)}
      />
      <View
        pointerEvents="none"
        className={cn('absolute bottom-0.5 left-0 top-0.5 w-0.5', className)}
      />
      <View
        pointerEvents="none"
        className={cn('absolute bottom-0.5 right-0 top-0.5 w-0.5', className)}
      />
    </>
  );
}
