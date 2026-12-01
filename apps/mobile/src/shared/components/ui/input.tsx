import { cn } from '@/shared/lib/utils';
import { useState } from 'react';
import { Platform, TextInput } from 'react-native';

function Input({
  className,
  onFocus,
  onBlur,
  ...props
}: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  // Pas de `focus-visible` en natif : le champ actif se repère à sa bordure dorée.
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      className={cn(
        'border-input bg-night-900 text-foreground flex h-11 w-full min-w-0 flex-row items-center border-2 px-3 py-1 text-base leading-5',
        props.editable === false &&
          cn(
            'opacity-50',
            Platform.select({ web: 'disabled:pointer-events-none disabled:cursor-not-allowed' }),
          ),
        Platform.select({
          web: cn(
            'placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground outline-none transition-[color,box-shadow] md:text-sm',
            'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
            'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive',
          ),
          native: 'placeholder:text-muted-foreground',
        }),
        className,
        // Après `className` : le champ actif se repère même s'il est en erreur
        // (le message d'erreur, lui, reste affiché sous le champ).
        focused && 'border-ring',
      )}
      {...props}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
    />
  );
}

export { Input };
