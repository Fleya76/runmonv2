import type { ActivityKind } from '@runmon/contracts';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  isRunLocationActive,
  RUN_LOCATION_OPTIONS,
  RUN_LOCATION_TASK,
  stopRunLocationUpdates,
} from './run-location-task';
import { isFull, startSession } from './run-session';
import { runTrackingStore } from './run-store';

export type TrackerStatus =
  | { kind: 'idle' }
  | { kind: 'requesting' }
  | { kind: 'denied'; canAskAgain: boolean }
  | { kind: 'services-off' }
  /** `background` : le suivi continue écran verrouillé ; sinon, l'application doit rester ouverte. */
  | { kind: 'running'; background: boolean }
  /** En pause : le GPS reste allumé, mais ni le temps ni le chemin ne comptent. */
  | { kind: 'paused'; background: boolean }
  | { kind: 'stopped' }
  /** Sortie retrouvée sur l'appareil après la fermeture de l'application : à reprendre ou envoyer. */
  | { kind: 'recovered' };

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

  // Écran rouvert : une sortie sauvegardée (application tuée par le système) ou
  // encore suivie par la tâche GPS est retrouvée au lieu d'être perdue.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const existing =
        runTrackingStore.getSession() ?? runTrackingStore.restore({ tracking: false })?.session;
      if (!existing) return;
      const live = await isRunLocationActive();
      if (cancelled) return;
      if (live && runTrackingStore.getSession()?.pausedAt === null) {
        setStatus({ kind: 'running', background: true });
      } else if (live) {
        setStatus({ kind: 'paused', background: true });
      } else {
        runTrackingStore.finish();
        setStatus({ kind: 'recovered' });
      }
      setNow(Date.now());
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Tracé plein (plus de 10 h) : la sortie est terminée. La tâche d'arrière-plan
  // s'arrête d'elle-même, le repli au premier plan dans son callback.
  const full = session !== null && isFull(session);
  const current: TrackerStatus =
    (status.kind === 'running' || status.kind === 'paused') && full ? { kind: 'stopped' } : status;

  // Chronomètre affiché : une mise à jour par seconde pendant la sortie (rattrapée au retour au premier plan).
  useEffect(() => {
    if (current.kind !== 'running') return;
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [current.kind]);

  /** Démarre le GPS d'arrière-plan, ou le repli au premier plan. */
  const launchUpdates = useCallback(async () => {
    try {
      await Location.startLocationUpdatesAsync(RUN_LOCATION_TASK, RUN_LOCATION_OPTIONS);
      setStatus({ kind: 'running', background: true });
    } catch {
      foreground.current = await Location.watchPositionAsync(RUN_LOCATION_OPTIONS, (location) => {
        if (runTrackingStore.addLocations([location])) void stopTracking();
      });
      setStatus({ kind: 'running', background: false });
    }
  }, [stopTracking]);

  /** Autorisation et services de localisation ; `false` (et l'état affiché) s'ils manquent. */
  const ensureLocation = useCallback(async () => {
    setStatus({ kind: 'requesting' });
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== Location.PermissionStatus.GRANTED) {
      setStatus({ kind: 'denied', canAskAgain: permission.canAskAgain });
      return false;
    }
    if (!(await Location.hasServicesEnabledAsync())) {
      setStatus({ kind: 'services-off' });
      return false;
    }
    return true;
  }, []);

  const start = useCallback(
    async (kind: ActivityKind) => {
      if (!(await ensureLocation())) return;
      // Une tâche restée active (sortie précédente interrompue) ne doit pas alimenter la nouvelle.
      await stopTracking();
      const startedAt = Date.now();
      runTrackingStore.begin(startSession(Crypto.randomUUID(), kind, startedAt));
      setNow(startedAt);
      await launchUpdates();
    },
    [ensureLocation, launchUpdates, stopTracking],
  );

  /** Reprend une sortie retrouvée : le temps passé application fermée devient une pause. */
  const continueRecovered = useCallback(async () => {
    if (!(await ensureLocation())) {
      setStatus({ kind: 'recovered' });
      return;
    }
    runTrackingStore.continueRecovered(Date.now());
    setNow(Date.now());
    await launchUpdates();
  }, [ensureLocation, launchUpdates]);

  const pause = useCallback(() => {
    if (status.kind !== 'running') return;
    runTrackingStore.pause(Date.now());
    setNow(Date.now());
    setStatus({ kind: 'paused', background: status.background });
  }, [status]);

  const resume = useCallback(() => {
    if (status.kind !== 'paused') return;
    runTrackingStore.resume(Date.now());
    setNow(Date.now());
    setStatus({ kind: 'running', background: status.background });
  }, [status]);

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

  return { status: current, session, now, start, stop, reset, pause, resume, continueRecovered };
}
