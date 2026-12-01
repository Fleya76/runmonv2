import { runTrackingStore } from './run-store';

/** Une sortie interrompue (application fermée par le système) attend sur l'appareil. */
export function hasSavedRun(): boolean {
  return runTrackingStore.hasSaved();
}
