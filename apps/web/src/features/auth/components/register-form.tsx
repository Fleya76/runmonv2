'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  AuthErrorCode,
  PASSWORD_MIN_LENGTH,
  type RegisterInput,
  type RegisterRequest,
  registerRequestSchema,
} from '@runmon/contracts';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { Alert } from '@/shared/components/ui/alert';
import { Button } from '@/shared/components/ui/button';
import { TextField } from '@/shared/components/text-field';
import { applyApiError } from '@/shared/lib/form-errors';
import { register as registerAccount } from '../api/auth-api';

export function RegisterForm() {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput, unknown, RegisterRequest>({
    resolver: zodResolver(registerRequestSchema),
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await registerAccount(values);
      router.replace('/');
      router.refresh();
    } catch (error) {
      applyApiError(error, setError, {
        [AuthErrorCode.EmailAlreadyRegistered]: 'Un compte existe déjà avec cette adresse.',
      });
    }
  });

  return (
    <form className="flex flex-col gap-6" onSubmit={(event) => void onSubmit(event)} noValidate>
      <h1>Créer un compte</h1>
      {errors.root?.message && <Alert variant="destructive">{errors.root.message}</Alert>}
      <TextField
        label="Nom affiché"
        autoComplete="name"
        error={errors.displayName?.message}
        {...register('displayName')}
      />
      <TextField
        label="E-mail"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register('email')}
      />
      <TextField
        label="Mot de passe"
        type="password"
        autoComplete="new-password"
        hint={`Au moins ${PASSWORD_MIN_LENGTH} caractères. Une phrase est plus simple à retenir.`}
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" pending={isSubmitting}>
        Créer mon compte
      </Button>
      <p className="flex flex-wrap justify-between gap-2 text-sm">
        <Link href="/login">J’ai déjà un compte</Link>
      </p>
    </form>
  );
}
