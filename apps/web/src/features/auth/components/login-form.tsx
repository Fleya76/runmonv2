'use client';

import type { Route } from 'next';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AuthErrorCode,
  type LoginInput,
  type LoginRequest,
  loginRequestSchema,
} from '@runmon/contracts';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { Alert } from '@/shared/components/ui/alert';
import { Button } from '@/shared/components/ui/button';
import { TextField } from '@/shared/components/text-field';
import { applyApiError } from '@/shared/lib/form-errors';
import { login } from '../api/auth-api';

/** `redirectTo` : chemin interne déjà validé (`safeRedirectPath`). */
export function LoginForm({ redirectTo = '/' }: { redirectTo?: Route }) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput, unknown, LoginRequest>({ resolver: zodResolver(loginRequestSchema) });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await login(values);
      router.replace(redirectTo);
      router.refresh();
    } catch (error) {
      applyApiError(error, setError, {
        [AuthErrorCode.InvalidCredentials]: 'E-mail ou mot de passe incorrect.',
      });
    }
  });

  return (
    <form className="flex flex-col gap-6" onSubmit={(event) => void onSubmit(event)} noValidate>
      <h1>Connexion</h1>
      {errors.root?.message && <Alert variant="destructive">{errors.root.message}</Alert>}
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
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" pending={isSubmitting}>
        Se connecter
      </Button>
      <p className="flex flex-wrap justify-between gap-2 text-sm">
        <Link href="/forgot-password">Mot de passe oublié ?</Link>
        <Link href="/register">Créer un compte</Link>
      </p>
    </form>
  );
}
