import { type ComponentProps, type ReactNode, useId } from 'react';
import { Field, FieldDescription, FieldError, FieldLabel } from './ui/field';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';

interface FieldProps {
  label: string;
  error?: string | undefined;
  hint?: string;
}

/** Relie libellé, aide et erreur au champ pour les lecteurs d'écran. */
function useFieldIds(id: string | undefined, { hint, error }: FieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  return {
    inputId,
    hintId,
    errorId,
    control: {
      id: inputId,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': [hintId, errorId].filter(Boolean).join(' ') || undefined,
    },
  };
}

function FieldShell({
  label,
  error,
  hint,
  ids,
  children,
}: FieldProps & { ids: ReturnType<typeof useFieldIds>; children: ReactNode }) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={ids.inputId}>{label}</FieldLabel>
      {children}
      {hint && <FieldDescription id={ids.hintId}>{hint}</FieldDescription>}
      {error && <FieldError id={ids.errorId}>{error}</FieldError>}
    </Field>
  );
}

export function TextField({
  label,
  error,
  hint,
  id,
  ...props
}: FieldProps & ComponentProps<typeof Input>) {
  const ids = useFieldIds(id, { label, error, hint });
  return (
    <FieldShell label={label} error={error} hint={hint} ids={ids}>
      <Input {...props} {...ids.control} />
    </FieldShell>
  );
}

export function TextareaField({
  label,
  error,
  hint,
  id,
  ...props
}: FieldProps & ComponentProps<typeof Textarea>) {
  const ids = useFieldIds(id, { label, error, hint });
  return (
    <FieldShell label={label} error={error} hint={hint} ids={ids}>
      <Textarea {...props} {...ids.control} />
    </FieldShell>
  );
}
