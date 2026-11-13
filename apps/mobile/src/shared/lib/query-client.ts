import {
  focusManager,
  MutationCache,
  onlineManager,
  QueryCache,
  QueryClient,
} from '@tanstack/react-query';
import * as Network from 'expo-network';
import { AppState } from 'react-native';
import { session } from './api';
import { isSessionRejected, shouldRetry } from './retry';
import { detectUpgradeRequired } from './upgrade-required';

// Hors ligne, TanStack Query met les requêtes en pause et les relance au retour du réseau.
onlineManager.setEventListener((setOnline) => {
  const subscription = Network.addNetworkStateListener((state) => {
    setOnline(state.isConnected !== false);
  });
  return () => subscription.remove();
});

// Retour au premier plan : les données affichées sont rafraîchies si elles sont périmées.
focusManager.setEventListener((setFocused) => {
  const subscription = AppState.addEventListener('change', (status) => {
    setFocused(status === 'active');
  });
  return () => subscription.remove();
});

function onError(error: unknown) {
  if (detectUpgradeRequired(error)) return;
  if (isSessionRejected(error)) void session.reject();
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: {
    queries: { retry: shouldRetry, staleTime: 30_000 },
    mutations: { retry: false },
  },
});
