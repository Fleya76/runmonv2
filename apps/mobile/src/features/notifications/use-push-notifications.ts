import * as Notifications from 'expo-notifications';
import { type Href, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { registerForPush } from './push-registration';
import { pushTarget } from './push-target';

/**
 * Notifications push du joueur connecté (ADR 0022) : enregistre l'appareil une
 * fois par session, et ouvre l'écran visé quand il touche une notification,
 * y compris celle qui a lancé l'app.
 */
export function usePushNotifications(enabled: boolean): void {
  const router = useRouter();
  const lastResponse = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!enabled) return;
    registerForPush().catch(() => {
      // Hors ligne, permission refusée, appareil sans service push : le jeu continue sans.
    });
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !lastResponse) return;
    if (lastResponse.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const target = pushTarget(lastResponse.notification.request.content.data);
    // Une seule navigation par toucher, même si l'écran se remonte.
    Notifications.clearLastNotificationResponse();
    if (target) router.push(target as Href);
  }, [enabled, lastResponse, router]);
}
