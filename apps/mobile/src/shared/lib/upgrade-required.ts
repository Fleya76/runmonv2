import { ApiError } from '@runmon/api-client';
import { ErrorCode } from '@runmon/contracts';
import { useSyncExternalStore } from 'react';

let required = false;
const listeners = new Set<() => void>();

/** À appeler sur toute erreur d'API : bascule l'application vers l'écran de mise à jour. */
export function detectUpgradeRequired(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.code !== ErrorCode.ClientUpgradeRequired) return false;
  if (!required) {
    required = true;
    for (const listener of listeners) listener();
  }
  return true;
}

export function useUpgradeRequired(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => required,
  );
}
