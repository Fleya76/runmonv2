import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { isPushBlocked } from './push-permission';

/**
 * Vrai si le téléphone bloque les notifications de RunMon. Relu au retour dans
 * l'app : le joueur vient peut-être de les rouvrir dans les réglages.
 */
export function usePushBlocked(): boolean {
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let mounted = true;
    const check = () => {
      Notifications.getPermissionsAsync()
        .then((permission) => {
          if (mounted) setBlocked(isPushBlocked(permission));
        })
        .catch(() => {
          // État inconnu : on n'affiche pas d'avertissement plutôt qu'un faux.
        });
    };
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);
  return blocked;
}
