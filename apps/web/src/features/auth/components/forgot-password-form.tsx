'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type PasswordResetRequest, passwordResetRequestSchema } from '@runmon/contracts';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { Alert } from '@/shared/components/ui/alert';
import { Button } from '@/shared/components/ui/button';
import { TextField } from '@/shared/components/text-field';
import { applyApiError } from '@/shared/lib/form-errors';
import { requestPasswordReset } from '../api/auth-api';

export function ForgotPasswordForm() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isSubmitSuccessful },
  } = useForm<PasswordResetRequest>({ resolver: zodResolver(passwordResetRequestSchema) });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await requestPasswordReset(values);
    } catch (error) {
      applyApiError(error, setError);
      throw error; // garde `isSubmitSuccessful` à faux
    }
  });

  if (isSubmitSuccessful) {
    return (
      <div className="flex flex-col gap-6">
        <h1>Vérifiez vos e-mails</h1>
        {/* Même message que l'adresse existe ou non : ne révèle pas les comptes. */}
        <Alert variant="success" role="status">
          Si un compte correspond à cette adresse, un lien de réinitialisation vient d’y être
          envoyé. Il est valable une heure.
        </Alert>
        <Link href="/login">Retour à la connexion</Link>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => void onSubmit(event).catch(() => undefined)}
      noValidate
    >
      <h1>Mot de passe oublié</h1>
      {errors.root?.message && <Alert variant="destructive">{errors.root.message}</Alert>}
      <TextField
        label="E-mail"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <Button type="submit" pending={isSubmitting}>
        Recevoir un lien
      </Button>
      <p className="flex flex-wrap justify-between gap-2 text-sm">
        <Link href="/login">Retour à la connexion</Link>
      </p>
    </form>
  );
}
