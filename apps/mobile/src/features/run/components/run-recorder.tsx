import type { ActivityKind } from '@runmon/contracts';
import { Stack, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { formatDistance, formatDuration, formatPace } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { useSubmitActivity } from '../run-queries';
import { liveStats } from '../run-session';
import { useRunCues } from '../use-run-cues';
import { useRunTracker } from '../use-run-tracker';

const KINDS: { value: ActivityKind; label: string }[] = [
  { value: 'run', label: 'Course' },
  { value: 'walk', label: 'Marche' },
];

function BigStat({ label, value }: { label: string; value: string }) {
  return (
    <View className="items-center gap-1">
      <Text className="text-2xl font-bold" accessibilityLabel={`${label} : ${value}`}>
        {value}
      </Text>
      <Text variant="muted">{label}</Text>
    </View>
  );
}

export function RunRecorder() {
  const router = useRouter();
  const tracker = useRunTracker();
  const submit = useSubmitActivity();
  const [kind, setKind] = useState<ActivityKind>('run');
  const { status, session } = tracker;
  const stats = session ? liveStats(session, tracker.now) : null;
  const running = status.kind === 'running';
  const [voice, setVoice] = useState(true);
  useRunCues(running && stats ? stats.distanceM : null, stats?.elapsedS ?? 0, voice);

  const send = () => {
    if (!session) return;
    submit.mutate(
      { clientId: session.clientId, kind: session.kind, points: session.points },
      {
        onSuccess: (result) =>
          router.replace({
            pathname: '/activity/[activityId]',
            params: { activityId: result.activity.id },
          }),
      },
    );
  };

  const confirmStop = () =>
    Alert.alert('Terminer la sortie ?', undefined, [
      { text: 'Continuer', style: 'cancel' },
      { text: 'Terminer', onPress: tracker.stop },
    ]);

  const confirmDiscard = () =>
    Alert.alert('Abandonner cette sortie ?', 'Elle ne sera pas enregistrée.', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Abandonner', style: 'destructive', onPress: () => router.back() },
    ]);

  return (
    <View className="gap-6">
      {/* Pas de retour arrière accidentel pendant l'enregistrement ou l'envoi. */}
      <Stack.Screen
        options={{
          title: running ? 'Sortie en cours' : 'Nouvelle sortie',
          headerBackVisible: !running && session === null,
          gestureEnabled: !running && session === null,
        }}
      />

      {status.kind === 'idle' ||
      status.kind === 'requesting' ||
      status.kind === 'denied' ||
      status.kind === 'services-off' ? (
        <View className="gap-4">
          <View accessibilityRole="radiogroup" className="flex-row gap-3">
            {KINDS.map((option) => (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: kind === option.value }}
                onPress={() => setKind(option.value)}
                className={cn(
                  'bg-card active:bg-accent h-11 flex-1 items-center justify-center rounded-lg border-2',
                  kind === option.value ? 'border-primary' : 'border-border',
                )}
              >
                <Text className="font-medium">{option.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text className="text-muted-foreground">
            Gardez l’application ouverte pendant la sortie : la distance est mesurée par le GPS du
            téléphone, puis vérifiée par le serveur.
          </Text>
          {status.kind === 'denied' ? (
            <View className="gap-3">
              <Banner
                tone="error"
                message="RunMon a besoin de votre position pendant la sortie pour mesurer la distance."
              />
              {!status.canAskAgain ? (
                <Button variant="outline" onPress={() => void Linking.openSettings()}>
                  <Text>Ouvrir les réglages</Text>
                </Button>
              ) : null}
            </View>
          ) : null}
          {status.kind === 'services-off' ? (
            <Banner tone="error" message="Activez la localisation du téléphone, puis réessayez." />
          ) : null}
          <Button
            size="lg"
            pending={status.kind === 'requesting'}
            onPress={() => void tracker.start(kind)}
          >
            <Text>Démarrer</Text>
          </Button>
        </View>
      ) : null}

      {stats && session ? (
        <View className="gap-6">
          <View accessibilityLiveRegion="polite" className="items-center gap-2 py-6">
            <Text
              className="text-2xl font-bold"
              accessibilityLabel={`Distance : ${formatDistance(stats.distanceM)}`}
            >
              {formatDistance(stats.distanceM)}
            </Text>
            <Text variant="muted">{running ? 'GPS actif' : 'Sortie terminée'}</Text>
          </View>
          <View className="flex-row justify-around">
            <BigStat label="Durée" value={formatDuration(stats.elapsedS)} />
            <BigStat label="Allure" value={formatPace(stats.elapsedS, stats.distanceM)} />
            <BigStat label="D+" value={`${stats.elevationGainM} m`} />
          </View>
          {session.mockedPoints > 0 ? (
            <Banner
              tone="error"
              message="Position simulée détectée : ces points ne sont pas comptés."
            />
          ) : null}
          {stats.tooFast ? (
            <Banner
              tone="error"
              message="Vitesse trop élevée pour une sortie à pied : les segments au-delà de 25 km/h ne comptent pas."
            />
          ) : null}
        </View>
      ) : null}

      {running ? (
        <>
          <Button
            variant="outline"
            accessibilityRole="switch"
            accessibilityState={{ checked: voice }}
            onPress={() => setVoice((value) => !value)}
          >
            <Text>{voice ? 'Annonces vocales : activées' : 'Annonces vocales : coupées'}</Text>
          </Button>
          <Button size="lg" variant="destructive" onPress={confirmStop}>
            <Text>Terminer</Text>
          </Button>
        </>
      ) : null}

      {status.kind === 'stopped' && stats ? (
        <View className="gap-3">
          {stats.tooShort ? (
            <Banner tone="error" message="Sortie trop courte pour être enregistrée." />
          ) : (
            <>
              {submit.isError ? (
                <Banner
                  tone="error"
                  message={`${describeApiError(submit.error)} Votre sortie est conservée : renvoyez-la quand vous voulez, elle ne sera comptée qu’une fois.`}
                />
              ) : null}
              <Button size="lg" pending={submit.isPending} onPress={send}>
                <Text>{submit.isError ? 'Renvoyer la sortie' : 'Enregistrer la sortie'}</Text>
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            disabled={submit.isPending}
            onPress={stats.tooShort ? () => router.back() : confirmDiscard}
          >
            <Text>{stats.tooShort ? 'Retour' : 'Abandonner'}</Text>
          </Button>
        </View>
      ) : null}
    </View>
  );
}
