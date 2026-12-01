/**
 * Sortie en cours, tenue hors de React : les positions arrivent par la tâche
 * GPS d'arrière-plan (écran verrouillé, application en fond), qui n'a pas accès
 * aux états des composants. L'écran s'y abonne et relit la session à son retour.
 *
 * La session est aussi recopiée sur l'appareil (`RunSessionStorage`) : si le
 * système tue l'application pendant la sortie, elle est retrouvée au retour
 * (« un tracé perdu est un bug critique », stratégie § 6).
 *
 * Sans dépendance à React Native : la logique se teste en isolation.
 */
import {
  addLocation,
  closeSession,
  isFull,
  type LocationSample,
  pauseSession,
  resumeSession,
  type RunSession,
} from './run-session';

type Listener = () => void;

/** Copie de la sortie sur l'appareil. `finished` : « Terminer » a été touché. */
export interface SavedRun {
  session: RunSession;
  finished: boolean;
}

export interface RunSessionStorage {
  load: () => SavedRun | null;
  save: (run: SavedRun) => void;
  remove: () => void;
}

export interface RunTrackingStore {
  getSession: () => RunSession | null;
  begin: (session: RunSession) => void;
  /** Ajoute un lot de positions ; renvoie `true` si le tracé est plein (la sortie doit s'arrêter). */
  addLocations: (samples: readonly LocationSample[]) => boolean;
  pause: (now: number) => void;
  resume: (now: number) => void;
  /** Sortie terminée : la session reste lisible (envoi), les positions tardives sont ignorées. */
  finish: () => void;
  clear: () => void;
  /**
   * Recharge la sortie sauvegardée si aucune n'est en mémoire (application relancée).
   * `tracking` : la tâche GPS relancée par le système continue d'alimenter une sortie
   * non terminée ; depuis l'écran, la sortie revient arrêtée.
   */
  restore: (options: { tracking: boolean }) => SavedRun | null;
  /** Reprend l'enregistrement d'une sortie récupérée : le temps écoulé devient une pause. */
  continueRecovered: (now: number) => void;
  /** Une sortie sauvegardée attend d'être reprise ou envoyée. */
  hasSaved: () => boolean;
  subscribe: (listener: Listener) => () => void;
}

/** Écrire 20 000 points à chaque position coûterait trop : une copie toutes les 15 s au plus. */
export const SAVE_EVERY_MS = 15_000;

export function createRunTrackingStore(
  storage: RunSessionStorage | null = null,
  clock: () => number = Date.now,
): RunTrackingStore {
  let session: RunSession | null = null;
  let tracking = false;
  let lastSave = 0;
  const listeners = new Set<Listener>();
  const emit = () => listeners.forEach((listener) => listener());

  const save = (force: boolean) => {
    if (!storage || !session) return;
    const now = clock();
    if (!force && now - lastSave < SAVE_EVERY_MS) return;
    lastSave = now;
    try {
      storage.save({ session, finished: !tracking });
    } catch {
      // Disque plein ou indisponible : la sortie continue en mémoire.
    }
  };
  const load = (): SavedRun | null => {
    try {
      return storage?.load() ?? null;
    } catch {
      return null;
    }
  };

  return {
    getSession: () => session,
    begin(next) {
      session = next;
      tracking = true;
      save(true);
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
        save(false);
        emit();
      }
      return isFull(next);
    },
    pause(now) {
      if (!session || !tracking) return;
      session = pauseSession(session, now);
      save(true);
      emit();
    },
    resume(now) {
      if (!session || !tracking) return;
      session = resumeSession(session, now);
      save(true);
      emit();
    },
    finish() {
      if (session) session = closeSession(session);
      tracking = false;
      save(true);
      emit();
    },
    clear() {
      session = null;
      tracking = false;
      try {
        storage?.remove();
      } catch {
        // Rien à supprimer.
      }
      emit();
    },
    restore(options) {
      if (session) return null;
      const saved = load();
      if (!saved) return null;
      session = saved.session;
      tracking = options.tracking && !saved.finished;
      emit();
      return saved;
    },
    continueRecovered(now) {
      if (!session || tracking) return;
      const lastPoint = session.points.at(-1)?.t ?? session.startedAt;
      // Le temps passé application fermée est une pause : ni durée, ni chemin comptés.
      session = resumeSession(pauseSession(closeSession(session), lastPoint + 1), now);
      tracking = true;
      save(true);
      emit();
    },
    hasSaved: () => session === null && load() !== null,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
