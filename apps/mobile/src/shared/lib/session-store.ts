/** Stockage persistant minimal : implémenté par SecureStore sur le téléphone, par une Map en test. */
export interface KeyValueStorage {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

const TOKEN_KEY = 'runmon.session-token';

/**
 * Jeton de session : persistant dans le stockage chiffré du système (Keychain,
 * Keystore) et gardé en mémoire pour les appels réseau, sans relecture du disque
 * à chaque requête.
 */
export function createSessionStore(storage: KeyValueStorage) {
  let token: string | null = null;
  const rejectedListeners = new Set<() => void>();

  async function clear(): Promise<void> {
    token = null;
    await storage.deleteItemAsync(TOKEN_KEY);
  }

  return {
    current: (): string | null => token,

    /**
     * Le serveur a refusé la session (401) : on l'oublie et on prévient les
     * abonnés (le contexte d'authentification bascule vers la connexion).
     */
    async reject(): Promise<void> {
      if (token === null) return;
      await clear();
      for (const listener of rejectedListeners) listener();
    },

    onRejected(listener: () => void): () => void {
      rejectedListeners.add(listener);
      return () => rejectedListeners.delete(listener);
    },

    async restore(): Promise<string | null> {
      try {
        token = await storage.getItemAsync(TOKEN_KEY);
      } catch {
        // Stockage illisible (restauration de sauvegarde sur un autre appareil…) :
        // on repart déconnecté plutôt que de bloquer l'application.
        token = null;
      }
      return token;
    },

    async save(value: string): Promise<void> {
      token = value;
      await storage.setItemAsync(TOKEN_KEY, value);
    },

    clear,
  };
}

export type SessionStore = ReturnType<typeof createSessionStore>;
