import type { Metadata } from 'next';
import { LoginForm } from '@/features/auth';

export const metadata: Metadata = { title: 'Connexion' };

export default function LoginPage() {
  return <LoginForm />;
}
