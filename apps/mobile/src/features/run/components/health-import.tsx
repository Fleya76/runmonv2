import { ApiError } from '@runmon/api-client';
import { RULES } from '@runmon/game-core';
import * as Crypto from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { GameIcon } from '@/shared/components/game-icon';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { formatDateTime } from '@/shared/lib/format';
import { describeApiError } from '@/shared/lib/form-errors';
import {
  latestWorkouts,
  toTrackPoints,
  uuidFromHash,
  type HealthSource,
  type HealthWorkout,
} from '../health/health-import';
import { healthSourceLabel, isRunningInExpoGo, loadHealthSource } from '../health/health-source';
import { runMessages } from '../i18n';
import { useSubmitActivity } from '../run-queries';

const MAX_LISTED_WORKOUTS = 10;

/** Import d'une séance d'Apple Santé ou de Health Connect, choisie par le joueur. */
export function HealthImport() {
  const t = useMessages(runMessages).health;
  const label = healthSourceLabel();
  if (!label) return null;
  if (isRunningInExpoGo) {
    return __DEV__ ? <Text variant="muted">{t.expoGo(label)}</Text> : null;
  }
  return <HealthImportPanel label={label} />;
}

function HealthImportPanel({ label }: { label: string }) {
  const router = useRouter();
  const submit = useSubmitActivity();
  const [source, setSource] = useState<HealthSource | null>(null);
  const [workouts, setWorkouts] = useState<HealthWorkout[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const all = useMessages(runMessages);
  const t = all.health;

  const load = async () => {
    setLocalError(null);
    setLoading(true);
    try {
      const health = source ?? (await loadHealthSource());
      setSource(health);
      const access = await health.requestAccess();
      if (access === 'unavailable') {
        setLocalError(t.unavailable(label));
        return;
      }
      if (access === 'denied') {
        setLocalError(t.denied(label));
        return;
      }
      const since = new Date(Date.now() - RULES.import.maxAgeDays * 24 * 60 * 60 * 1000);
      setWorkouts(latestWorkouts(await health.listWorkouts(since), MAX_LISTED_WORKOUTS));
    } catch {
      setLocalError(t.unreadable(label));
    } finally {
      setLoading(false);
    }
  };

  const importWorkout = async (workout: HealthWorkout) => {
    if (!source) return;
    setLocalError(null);
    setImportingId(workout.id);
    try {
      const points = toTrackPoints(await source.readRoute(workout.id));
      if (points.length < 2) {
        setLocalError(t.noRoute);
        return;
      }
      const hash = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        `health:${workout.id}`,
      );
      const result = await submit.mutateAsync({
        clientId: uuidFromHash(hash),
        kind: workout.kind,
        source: 'gpx',
        points,
      });
      router.push({
        pathname: '/activity/[activityId]',
        params: { activityId: result.activity.id },
      });
    } catch (error) {
      // Les erreurs d'API sont affichées via `submit.error`.
      if (!(error instanceof ApiError)) {
        setLocalError(t.routeUnreadable);
      }
    } finally {
      setImportingId(null);
    }
  };

  const error = localError ?? (submit.error ? describeApiError(submit.error) : null);
  return (
    <View className="gap-2">
      {error ? <Banner tone="error" message={error} /> : null}
      <Button variant="secondary" pending={loading} onPress={() => void load()}>
        <GameIcon name="shoe" size={24} />
        <Text>{t.importFrom(label)}</Text>
      </Button>
      {workouts?.length === 0 ? (
        <Text variant="muted">{t.none(RULES.import.maxAgeDays, label)}</Text>
      ) : null}
      {workouts?.map((workout) => (
        <Button
          key={workout.id}
          variant="outline"
          pending={importingId === workout.id}
          disabled={importingId !== null}
          accessibilityLabel={t.importLabel(
            all.kinds[workout.kind],
            formatDateTime(workout.startedAt.toISOString()),
          )}
          onPress={() => void importWorkout(workout)}
        >
          <Text>
            {all.kinds[workout.kind]} · {formatDateTime(workout.startedAt.toISOString())}
          </Text>
        </Button>
      ))}
    </View>
  );
}
