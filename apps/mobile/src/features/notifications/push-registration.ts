import { unwrap } from '@runmon/api-client';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { z } from 'zod';
import { pick } from '@/shared/i18n/messages';
import { api } from '@/shared/lib/api';
import { notificationMessages } from './i18n';

/** Jeton enregistré auprès de l'API pendant cette session, à retirer à la déconnexion. */
let registeredToken: string | null = null;

/** Notifications reçues app ouverte : affichées comme les autres. */
Notifications.setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
});

const easSchema = z.object({ projectId: z.string().min(1) });

/** Projet EAS : dans `extra.eas` d'app.json, ou fourni par le build EAS. */
function projectId(): string | undefined {
  const sources: unknown[] = [
    (Constants.expoConfig?.extra as { eas?: unknown } | undefined)?.eas,
    Constants.easConfig as unknown,
  ];
  for (const source of sources) {
    const parsed = easSchema.safeParse(source);
    if (parsed.success) return parsed.data.projectId;
  }
  return undefined;
}

/**
 * Demande l'autorisation, obtient le jeton Expo et l'enregistre auprès de
 * l'API. Sans projet EAS configuré, ou sur Expo Go Android (qui ne reçoit plus
 * de notifications distantes), renvoie `false` sans erreur : le jeu marche
 * sans notifications.
 */
export async function registerForPush(): Promise<boolean> {
  const id = projectId();
  if (!id || Platform.OS === 'web') return false;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: pick(notificationMessages).channel,
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  let granted = current.granted;
  if (!granted && current.canAskAgain) {
    ({ granted } = await Notifications.requestPermissionsAsync());
  }
  if (!granted) return false;

  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: id });
  await unwrap(
    api.PUT('/api/v1/notifications/devices', {
      body: { token, platform: Platform.OS === 'ios' ? 'ios' : 'android' },
    }),
  );
  registeredToken = token;
  return true;
}

/** À appeler avant la déconnexion : l'appareil ne doit plus notifier ce compte. */
export async function unregisterPushDevice(): Promise<void> {
  const token = registeredToken;
  if (!token) return;
  registeredToken = null;
  await unwrap(
    api.DELETE('/api/v1/notifications/devices/{token}', { params: { path: { token } } }),
  );
}
