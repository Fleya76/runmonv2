import { TextClassContext } from '@/shared/components/ui/text';
import { PixelOutline } from '@/shared/components/pixel-frame';
import { cn } from '@/shared/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { useColors } from '@/shared/lib/theme';

/**
 * Bouton Pixel Art à relief (docs/design/direction-artistique.md § 6.1) : face
 * biseautée, contour cranté et ombre dure de 4 dp qui s'écrase à l'appui.
 * Les noms de variantes restent ceux de React Native Reusables (`default`,
 * `outline`…) pour les écrans existants ; `reward` est réservé aux récompenses.
 */
const faceVariants = cva(
  'flex-row items-center justify-center gap-2 border-b-4 border-l-2 border-r-2 border-t-2',
  {
    variants: {
      variant: {
        default:
          'bg-ember border-b-ember-dark border-l-ember-light border-r-ember-dark border-t-ember-light',
        reward:
          'bg-gold border-b-gold-dark border-l-gold-light border-r-gold-dark border-t-gold-light',
        destructive:
          'bg-ruby border-b-ruby-dark border-l-ruby-light border-r-ruby-dark border-t-ruby-light',
        outline:
          'bg-night-700 border-b-night-800 border-l-night-600 border-r-night-800 border-t-night-600',
        secondary:
          'bg-night-700 border-b-night-800 border-l-night-600 border-r-night-800 border-t-night-600',
        ghost: 'border-0',
        link: 'border-0',
      },
      size: {
        default: 'min-h-10 px-4',
        sm: 'min-h-10 px-3',
        lg: 'min-h-12 px-6',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

const buttonTextVariants = cva('font-pixel-semibold text-base text-center', {
  variants: {
    variant: {
      default: 'text-night-950',
      reward: 'text-night-950',
      destructive: 'text-night-950',
      outline: 'text-paper',
      secondary: 'text-paper',
      ghost: 'text-night-200 underline',
      link: 'text-ember-light underline',
    },
    size: { default: '', sm: 'text-sm', lg: 'text-lg', icon: '' },
  },
  defaultVariants: { variant: 'default', size: 'default' },
});

/** Variantes sans cadre (texte seul). */
const FLAT = new Set(['ghost', 'link']);

type ButtonProps = React.ComponentProps<typeof Pressable> &
  React.RefAttributes<typeof Pressable> &
  VariantProps<typeof faceVariants> & {
    /** Désactive le bouton, affiche un indicateur et l'annonce comme occupé. */
    pending?: boolean;
  };

function Button({
  className,
  variant,
  size,
  pending = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const colors = useColors();
  const inactive = Boolean(disabled) || pending;
  const flat = FLAT.has(variant ?? 'default');
  const solid =
    variant === undefined ||
    variant === null ||
    variant === 'default' ||
    variant === 'reward' ||
    variant === 'destructive';
  const indicatorColor = solid ? colors.primaryForeground : colors.foreground;

  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
      <Pressable
        className={cn(!flat && 'mb-1', inactive && 'opacity-50', className)}
        role="button"
        disabled={inactive}
        aria-disabled={inactive}
        aria-busy={pending}
        {...props}
      >
        {(state) => {
          const pressed = state.pressed && !inactive;
          const content = (
            <>
              {pending && <ActivityIndicator size="small" color={indicatorColor} />}
              {typeof children === 'function' ? children(state) : children}
            </>
          );
          if (flat) {
            return (
              <View
                className={cn(faceVariants({ variant, size }), 'min-h-11', pressed && 'opacity-70')}
              >
                {content}
              </View>
            );
          }
          // `translate-y-*` pose des variables CSS (`--tw-translate-y`) : la classe doit être là
          // dès le premier rendu, sinon NativeWind « met à niveau » la vue à l'appui, la remonte
          // et journalise ses props — ce qui lit le contexte de navigation et plante
          // (« Couldn't find a LinkingContext context »).
          return (
            <View className={cn('grow p-0.5', pressed ? 'translate-y-1' : 'translate-y-0')}>
              <PixelOutline className="bg-night-950" />
              {pressed ? null : (
                <View
                  pointerEvents="none"
                  className="bg-night-950 absolute -bottom-1 left-0.5 right-0.5 h-1"
                />
              )}
              <View
                className={cn(faceVariants({ variant, size }), 'grow', pressed && 'border-b-2')}
              >
                {content}
              </View>
            </View>
          );
        }}
      </Pressable>
    </TextClassContext.Provider>
  );
}

export { Button, buttonTextVariants, faceVariants as buttonVariants };
export type { ButtonProps };
