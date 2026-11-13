'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  AuthErrorCode,
  PASSWORD_MIN_LENGTH,
  type PasswordResetConfirm,
  passwordResetConfirmSchema,
} from '@runmon/contracts';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { Alert } from '@/shared/components/ui/alert';
import { Button } from '@/shared/components/ui/button';
import { TextField } from '@/shared/components/text-field';
import { applyApiError } from '@/shared/lib/form-errors';
import { confirmPasswordReset } from '../api/auth-api';

export function ResetPasswordForm({ token }: { token: string }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm<PasswordResetConfirm>({
    resolver: zodResolver(passwordResetConfirmSchema),
    defaultValues: { token },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await confirmPasswordReset(values);
    } catch (error) {
      applyApiError(error, setError, {
        [AuthErrorCode.InvalidResetToken]:
          'Ce lien est invalide ou a expiré. Demandez-en un nouveau.',
      });
      throw error;
    }
  });

  if (isSubmitSuccessful) {
    return (
      <div className="flex flex-col gap-6">
        <h1>Mot de passe modifié</h1>
        <Alert variant="success" role="status">
          Votre mot de passe a été changé et vos autres sessions ont été fermées.
        </Alert>
        <Link href="/login">Se connecter</Link>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => void onSubmit(event).catch(() => undefined)}
      noValidate
    >
      <h1>Nouveau mot de passe</h1>
      {(errors.root?.message ?? errors.token?.message) && (
        <Alert variant="destructive">{errors.root?.message ?? errors.token?.message}</Alert>
      )}
      <input type="hidden" {...register('token')} />
      <TextField
        label="Nouveau mot de passe"
        type="password"
        autoComplete="new-password"
        hint={`Au moins ${PASSWORD_MIN_LENGTH} caractères.`}
        error={errors.newPassword?.message}
        {...register('newPassword')}
      />
      <Button type="submit" pending={isSubmitting}>
        Enregistrer
      </Button>
      <p className="flex flex-wrap justify-between gap-2 text-sm">
        <Link href="/forgot-password">Demander un nouveau lien</Link>
      </p>
    </form>
  );
}
