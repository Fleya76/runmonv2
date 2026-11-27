import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import type { HealthSource } from './health-import';

/** Nom du service de santé de la plateforme. */
export const healthSourceLabel =
  Platform.OS === 'ios' ? 'Apple Santé' : Platform.OS === 'android' ? 'Health Connect' : null;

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
