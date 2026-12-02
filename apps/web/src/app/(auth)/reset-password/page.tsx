import type { Metadata } from 'next';
import Link from 'next/link';
import { ResetPasswordForm } from '@/features/auth';
import { Alert } from '@/shared/components/ui/alert';

export const metadata: Metadata = {
  title: 'Nouveau mot de passe',
  // Le jeton est dans l'URL : ne pas le transmettre aux sites liés.
  referrer: 'no-referrer',
};

export default async function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  const { token } = await searchParams;

  if (typeof token !== 'string' || token.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <h1>Lien incomplet</h1>
        <Alert variant="destructive">Ce lien de réinitialisation est incomplet.</Alert>
        <p>
          <Link href="/forgot-password">Demander un nouveau lien</Link>
        </p>
      </div>
    );
  }

  return <ResetPasswordForm token={token} />;
}
