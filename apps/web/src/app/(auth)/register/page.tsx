import type { Metadata } from 'next';
import { RegisterForm } from '@/features/auth';
import { redirectIfSignedIn } from '@/features/auth/server';

export const metadata: Metadata = { title: 'Créer un compte' };

export default async function RegisterPage() {
  await redirectIfSignedIn('/');
  return <RegisterForm />;
}
