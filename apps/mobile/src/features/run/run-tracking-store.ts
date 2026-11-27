/**
 * Sortie en cours, tenue hors de React : les positions arrivent par la tâche
 * GPS d'arrière-plan (écran verrouillé, application en fond), qui n'a pas accès
 * aux états des composants. L'écran s'y abonne et relit la session à son retour.
 *
 * Sans dépendance à React Native : la logique se teste en isolation.
 */
import { addLocation, isFull, type LocationSample, type RunSession } from './run-session';

type Listener = () => void;

export interface RunTrackingStore {
  getSession: () => RunSession | null;
  begin: (session: RunSession) => void;
  /** Ajoute un lot de positions ; renvoie `true` si le tracé est plein (la sortie doit s'arrêter). */
  addLocations: (samples: readonly LocationSample[]) => boolean;
  /** Sortie terminée : la session reste lisible (envoi), les positions tardives sont ignorées. */
  finish: () => void;
  clear: () => void;
  subscribe: (listener: Listener) => () => void;
}

export function createRunTrackingStore(): RunTrackingStore {
  let session: RunSession | null = null;
  let tracking = false;
  const listeners = new Set<Listener>();
  const emit = () => listeners.forEach((listener) => listener());

  return {
    getSession: () => session,
    begin(next) {
      session = next;
      tracking = true;
      emit();
    },
    addLocations(samples) {
      // Positions tardives d'une sortie déjà terminée ou abandonnée : ignorées.
      if (!session || !tracking) return false;
      // Les lots ne sont pas garantis dans l'ordre chronologique.
      const ordered = [...samples].sort((a, b) => a.timestamp - b.timestamp);
      let next = session;
      for (const sample of ordered) next = addLocation(next, sample);
      if (next !== session) {
        session = next;
        emit();
      }
      return isFull(next);
    },
    finish() {
      tracking = false;
    },
    clear() {
      session = null;
      tracking = false;
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Instance unique : la tâche d'arrière-plan et l'écran de sortie partagent la même session. */
export const runTrackingStore = createRunTrackingStore();
