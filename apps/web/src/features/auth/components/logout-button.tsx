'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/shared/components/ui/button';
import { logout } from '../api/auth-api';

export function LogoutButton() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  async function onClick() {
    setPending(true);
    try {
      await logout();
    } finally {
      // Même si l'appel échoue (session déjà expirée…), on quitte l'espace connecté
      // et on vide le cache : aucune donnée du compte ne doit rester affichée.
      queryClient.clear();
      router.replace('/login');
      router.refresh();
    }
  }

  return (
    <Button variant="outline" pending={pending} onClick={() => void onClick()}>
      Se déconnecter
    </Button>
  );
}
