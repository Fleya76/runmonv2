/**
 * Tâche GPS d'arrière-plan d'une sortie : elle reçoit les positions écran
 * verrouillé ou application en fond (service de premier plan sur Android, mode
 * « location » en arrière-plan sur iOS) et les ajoute à la session en cours.
 *
 * `TaskManager.defineTask` doit être appelé au chargement du bundle, hors de
 * tout composant : `registerRunLocationTask` est appelé par la racine de l'app.
 */
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { pick } from '../../shared/i18n/messages';
import { runMessages } from './i18n';
import type { LocationSample } from './run-session';
import { runTrackingStore } from './run-store';

export const RUN_LOCATION_TASK = 'runmon-run-location';

/** Un point toutes les 2 s (Android) ou tous les 5 m : précis sans saturer la batterie ni le tracé. */
export function runLocationOptions(): Location.LocationTaskOptions {
  const notification = pick(runMessages).notification;
  return {
    accuracy: Location.Accuracy.BestForNavigation,
    timeInterval: 2_000,
    distanceInterval: 5,
    activityType: Location.ActivityType.Fitness,
    // Une pause automatique d'iOS (feu rouge, arrêt) couperait la sortie sans la relancer.
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: notification.title,
      notificationBody: notification.body,
      // Application tuée : pas de service orphelin qui consommerait la batterie.
      killServiceOnDestroy: true,
    },
  };
}

interface LocationTaskData {
  locations: LocationSample[];
}

let registered = false;

export function registerRunLocationTask(): void {
  if (registered) return;
  registered = true;
  TaskManager.defineTask<LocationTaskData>(RUN_LOCATION_TASK, async ({ data, error }) => {
    if (error || !data) return;
    // Application relancée en fond par le système (iOS) : la sortie en cours est
    // relue sur l'appareil plutôt que de perdre ces positions.
    runTrackingStore.restore({ tracking: true });
    const full = runTrackingStore.addLocations(data.locations);
    // Tracé plein (plus de 10 h) : la sortie s'arrête d'elle-même.
    if (full) await stopRunLocationUpdates();
  });
}

/** La tâche GPS d'une sortie tourne-t-elle encore (écran rouvert pendant une sortie) ? */
export async function isRunLocationActive(): Promise<boolean> {
  try {
    return await Location.hasStartedLocationUpdatesAsync(RUN_LOCATION_TASK);
  } catch {
    return false;
  }
}

/** Arrête la tâche si elle tourne (sans erreur si elle est déjà arrêtée). */
export async function stopRunLocationUpdates(): Promise<void> {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(RUN_LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(RUN_LOCATION_TASK);
    }
  } catch {
    // Tâche inconnue du système (jamais démarrée) : rien à arrêter.
  }
}
