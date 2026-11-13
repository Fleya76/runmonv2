import { createApiClient } from '@runmon/api-client';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { apiUrl } from './env';
import { createSessionStore } from './session-store';

/** Session de l'appareil, conservée dans le Keychain (iOS) ou le Keystore (Android). */
export const session = createSessionStore(SecureStore);

export const api = createApiClient({
  baseUrl: apiUrl,
  getAccessToken: () => session.current(),
  // Permet au serveur de détecter les versions obsolètes encore installées.
  headers: {
    'x-client-platform': Platform.OS,
    'x-client-version': Constants.expoConfig?.version ?? 'inconnue',
  },
});
