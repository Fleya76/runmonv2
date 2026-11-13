import { describe, expect, it } from 'vitest';
import { createSessionStore, type KeyValueStorage } from './session-store';

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItemAsync: (key) => Promise.resolve(data.get(key) ?? null),
    setItemAsync: (key, value) => {
      data.set(key, value);
      return Promise.resolve();
    },
    deleteItemAsync: (key) => {
      data.delete(key);
      return Promise.resolve();
    },
  };
}

describe('createSessionStore', () => {
  it('restaure le jeton persistant au démarrage', async () => {
    const storage = memoryStorage();
    await createSessionStore(storage).save('jeton-1');

    const store = createSessionStore(storage);
    expect(store.current()).toBeNull();
    expect(await store.restore()).toBe('jeton-1');
    expect(store.current()).toBe('jeton-1');
  });

  it('efface le jeton en mémoire et sur le disque', async () => {
    const storage = memoryStorage();
    const store = createSessionStore(storage);
    await store.save('jeton-1');
    await store.clear();
    expect(store.current()).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it('démarre déconnecté si le stockage est illisible', async () => {
    const store = createSessionStore({
      ...memoryStorage(),
      getItemAsync: () => Promise.reject(new Error('Keystore corrompu')),
    });
    expect(await store.restore()).toBeNull();
  });

  it('prévient les abonnés quand le serveur refuse la session, une seule fois', async () => {
    const store = createSessionStore(memoryStorage());
    let notified = 0;
    store.onRejected(() => notified++);
    await store.save('jeton-1');

    await store.reject();
    await store.reject();
    expect(notified).toBe(1);
    expect(store.current()).toBeNull();
  });
});
