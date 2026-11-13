'use client';

import { Alert, AlertAction, AlertDescription } from '@/shared/components/ui/alert';
import { Button } from '@/shared/components/ui/button';

/** Erreur inattendue dans l'espace connecté : message neutre et nouvel essai possible. */
export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Alert variant="destructive">
      <AlertDescription>Impossible d’afficher cette page pour le moment.</AlertDescription>
      <AlertAction>
        <Button variant="outline" size="sm" onClick={reset}>
          Réessayer
        </Button>
      </AlertAction>
    </Alert>
  );
}
