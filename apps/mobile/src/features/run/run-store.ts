/**
 * Instance unique de la sortie en cours : la tâche d'arrière-plan et l'écran de
 * sortie partagent la même session, recopiée dans un fichier de l'application.
 */
import { File, Paths } from 'expo-file-system';
import { z } from 'zod';
import {
  createRunTrackingStore,
  type RunSessionStorage,
  type SavedRun,
} from './run-tracking-store';

const savedRunSchema = z.object({
  finished: z.boolean(),
  session: z.object({
    clientId: z.string(),
    kind: z.enum(['run', 'walk']),
    startedAt: z.number(),
    points: z.array(
      z.object({
        lat: z.number(),
        lon: z.number(),
        t: z.number(),
        alt: z.number().nullable().optional(),
        accuracy: z.number().nullable().optional(),
      }),
    ),
    mockedPoints: z.number(),
    inaccuratePoints: z.number(),
    pauses: z.array(z.object({ from: z.number(), to: z.number() })),
    pausedAt: z.number().nullable(),
  }),
});

function runFile(): File {
  return new File(Paths.document, 'run-in-progress.json');
}

/** Lecture et écriture synchrones : la tâche GPS relancée par le système en a besoin d'emblée. */
export const fileRunStorage: RunSessionStorage = {
  load(): SavedRun | null {
    const file = runFile();
    if (!file.exists) return null;
    const parsed = savedRunSchema.safeParse(JSON.parse(file.textSync()));
    return parsed.success ? parsed.data : null;
  },
  save(run) {
    const file = runFile();
    if (!file.exists) file.create();
    file.writeSync(JSON.stringify(run));
  },
  remove() {
    const file = runFile();
    if (file.exists) file.delete();
  },
};

export const runTrackingStore = createRunTrackingStore(fileRunStorage);
