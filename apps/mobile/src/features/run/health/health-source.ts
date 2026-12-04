import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { pick } from '../../../shared/i18n/messages';
import { runMessages } from '../i18n';
import type { HealthSource } from './health-import';

/** Nom du service de santé de la plateforme, dans la langue de l'app (`null` ailleurs). */
export function healthSourceLabel(): string | null {
  if (Platform.OS === 'ios') return pick(runMessages).health.appleHealth;
  return Platform.OS === 'android' ? 'Health Connect' : null;
}

/** Expo Go ne contient pas les modules natifs de santé : il faut un build de l'app. */
export const isRunningInExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export async function loadHealthSource(): Promise<HealthSource> {
  if (Platform.OS === 'ios') {
    const { createHealthKitSource } = await import('./healthkit-source');
    return createHealthKitSource();
  }
  const { createHealthConnectSource } = await import('./health-connect-source');
  return createHealthConnectSource();
}
