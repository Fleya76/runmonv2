import type { ComponentProps } from 'react';
import { Text, type TextInputProps, View } from 'react-native';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { cn } from '@/shared/lib/utils';

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | undefined;
  hint?: string;
  /** Pour passer au champ suivant depuis le clavier (`setFocus` de React Hook Form). */
  ref?: ComponentProps<typeof Input>['ref'];
}

export function TextField({ label, error, hint, multiline, className, ...props }: TextFieldProps) {
  return (
    <View className="gap-1.5">
      <Label>{label}</Label>
      <Input
        {...props}
        multiline={multiline}
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        aria-invalid={Boolean(error)}
        className={cn(
          error && 'border-destructive',
          multiline && 'h-auto min-h-24 py-2',
          className,
        )}
        textAlignVertical={multiline ? 'top' : undefined}
      />
      {hint && !error && <Text className="text-muted-foreground text-sm">{hint}</Text>}
      {error && (
        <Text accessibilityLiveRegion="polite" className="text-destructive text-sm">
          {error}
        </Text>
      )}
    </View>
  );
}
