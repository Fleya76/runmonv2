import type { Metadata } from 'next';
import { RegisterForm } from '@/features/auth';

export const metadata: Metadata = { title: 'Créer un compte' };

export default function RegisterPage() {
  return <RegisterForm />;
}
