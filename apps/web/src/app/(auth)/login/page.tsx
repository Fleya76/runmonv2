import type { Metadata } from 'next';
import { LoginForm, safeRedirectPath } from '@/features/auth';
import { redirectIfSignedIn } from '@/features/auth/server';

export const metadata: Metadata = { title: 'Connexion' };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { next } = await searchParams;
  const redirectTo = safeRedirectPath(next);
  await redirectIfSignedIn(redirectTo);
  return <LoginForm redirectTo={redirectTo} />;
}
