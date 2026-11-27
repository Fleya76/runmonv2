import type { ActivityKind } from '@runmon/contracts';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  RUN_LOCATION_OPTIONS,
  RUN_LOCATION_TASK,
  stopRunLocationUpdates,
} from './run-location-task';
import { isFull, startSession } from './run-session';
import { runTrackingStore } from './run-tracking-store';

export type TrackerStatus =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'denied'; canAskAgain: boolean }
  | { kind: 'services-off' }
  /** `background` : le suivi continue écran verrouillé ; sinon, l'application doit rester ouverte. */
  | { kind: 'running'; background: boolean }
  | { kind: 'stopped' };

/**
 * Suivi GPS d'une sortie, y compris écran verrouillé et application en fond :
 * les positions passent par une tâche d'arrière-plan (`run-location-task`) et
 * s'accumulent dans `runTrackingStore`, que l'écran relit.
 *
 * Seule l'autorisation « pendant l'utilisation » est demandée : la sortie est
 * lancée par le joueur, application ouverte, ce qui suffit sur iOS (mode
 * « location » en arrière-plan) comme sur Android (service de premier plan avec
 * notification).
 *
 * Repli : là où la tâche d'arrière-plan n'est pas disponible (Expo Go sur iOS),
 * le suivi se fait au premier plan et l'écran le signale.
 */
export function useRunTracker() {
  const [status, setStatus] = useState<TrackerStatus>({ kind: 'idle' });
  const session = useSyncExternalStore(runTrackingStore.subscribe, runTrackingStore.getSession);
  const [now, setNow] = useState(() => Date.now());
  // Abonnement du repli au premier plan.
  const foreground = useRef<Location.LocationSubscription | null>(null);

  const stopTracking = useCallback(async () => {
    runTrackingStore.finish();
    foreground.current?.remove();
    foreground.current = null;
    await stopRunLocationUpdates();
  }, []);

  // Écran quitté (sortie envoyée ou abandonnée) : arrêt du GPS et oubli de la session.
  useEffect(
    () => () => {
      void stopTracking();
      runTrackingStore.clear();
    },
    [stopTracking],
  );

  // Tracé plein (plus de 10 h) : la sortie est terminée. La tâche d'arrière-plan
  // s'arrête d'elle-même, le repli au premier plan dans son callback.
  const full = session !== null && isFull(session);
  const current: TrackerStatus = status.kind === 'running' && full ? { kind: 'stopped' } : status;

  // Chronomètre affiché : une mise à jour par seconde pendant la sortie (rattrapée au retour au premier plan).
  useEffect(() => {
    if (current.kind !== 'running') return;
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [current.kind]);

  const start = useCallback(
    async (kind: ActivityKind) => {
      setStatus({ kind: 'requesting' });
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== Location.PermissionStatus.GRANTED) {
        setStatus({ kind: 'denied', canAskAgain: permission.canAskAgain });
        return;
      }
      if (!(await Location.hasServicesEnabledAsync())) {
        setStatus({ kind: 'services-off' });
        return;
      }
      // Une tâche restée active (sortie précédente interrompue) ne doit pas alimenter la nouvelle.
      await stopTracking();
      const startedAt = Date.now();
      runTrackingStore.begin(startSession(Crypto.randomUUID(), kind, startedAt));
      setNow(startedAt);
      try {
        await Location.startLocationUpdatesAsync(RUN_LOCATION_TASK, RUN_LOCATION_OPTIONS);
        setStatus({ kind: 'running', background: true });
      } catch {
        foreground.current = await Location.watchPositionAsync(RUN_LOCATION_OPTIONS, (location) => {
          if (runTrackingStore.addLocations([location])) void stopTracking();
        });
        setStatus({ kind: 'running', background: false });
      }
    },
    [stopTracking],
  );

  const stop = useCallback(() => {
    void stopTracking();
    setNow(Date.now());
    setStatus({ kind: 'stopped' });
  }, [stopTracking]);

  const reset = useCallback(() => {
    void stopTracking();
    runTrackingStore.clear();
    setStatus({ kind: 'idle' });
  }, [stopTracking]);

  return { status: current, session, now, start, stop, reset };
}
