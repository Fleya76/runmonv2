'use client';

import { ApiError } from '@runmon/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';

function shouldRetry(failureCount: number, error: unknown): boolean {
  // Une erreur 4xx ne se corrige pas en réessayant ; une panne réseau ou une 5xx peut-être.
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 2;
}

export function QueryProvider({ children }: { children: ReactNode }) {
  // Un client par onglet (et non un singleton de module) : sur le serveur, un
  // singleton partagerait le cache entre utilisateurs.
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: shouldRetry, staleTime: 30_000 },
          mutations: { retry: false },
        },
      }),
  );
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
