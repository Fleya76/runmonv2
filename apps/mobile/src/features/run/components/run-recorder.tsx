import type { ActivityKind } from '@runmon/contracts';
import { Stack, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { CreatureAvatar, useCreatures } from '@/features/creatures';
import { Banner } from '@/shared/components/banner';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { formatDistance, formatDuration, formatPace } from '@/shared/lib/format';
import { useStepBob } from '@/shared/lib/use-step-bob';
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
    <PixelFrame variant="panel" className="flex-1" contentClassName="items-center gap-0.5 py-2">
      <Text variant="number" className="text-paper" accessibilityLabel={`${label} : ${value}`}>
        {value}
      </Text>
      <Text variant="micro">{label}</Text>
    </PixelFrame>
  );
}

/** La créature active court avec le joueur : elle trottine plus vite pendant la sortie. */
function Companion({ running }: { running: boolean }) {
  const active = useCreatures().data?.find((creature) => creature.isActive);
  const bob = useStepBob(running ? 6 : 3, running ? 180 : 500);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: bob.get() }] }));
  if (!active) return null;
  return (
    <Animated.View style={motion} className="items-center">
      <CreatureAvatar speciesId={active.speciesId} size={128} />
    </Animated.View>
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
  const paused = status.kind === 'paused';
  /** Sortie en cours, en pause ou non : pas de retour arrière ni d'abandon par geste. */
  const recording = running || paused;
  const [voice, setVoice] = useState(true);
  useRunCues(running && stats ? stats.distanceM : null, stats?.elapsedS ?? 0, voice);

  const send = () => {
    if (!session) return;
    submit.mutate(
      {
        clientId: session.clientId,
        kind: session.kind,
        points: session.points,
        ...(session.pauses.length > 0 ? { pauses: session.pauses } : {}),
      },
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
          title: recording ? 'Sortie en cours' : 'Nouvelle sortie',
          headerBackVisible: !recording && session === null,
          gestureEnabled: !recording && session === null,
        }}
      />
      <Companion running={running} />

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
                className="flex-1 active:opacity-80"
              >
                <PixelFrame
                  variant="panel"
                  ring={kind === option.value ? 'ember' : 'none'}
                  raised
                  contentClassName={cn(
                    'min-h-10 items-center justify-center',
                    kind === option.value && 'bg-night-600',
                  )}
                >
                  <Text
                    variant="label"
                    className={kind === option.value ? 'text-ember-light' : 'text-paper'}
                  >
                    {option.label}
                  </Text>
                </PixelFrame>
              </Pressable>
            ))}
          </View>
          <Text className="text-muted-foreground">
            Vous pouvez verrouiller l’écran et ranger le téléphone : la distance est mesurée par le
            GPS, puis vérifiée par le serveur.
          </Text>
          {status.kind === 'denied' ? (
            <View className="gap-3">
              <Banner
                tone="error"
                message="RunMon a besoin de votre position pendant la sortie pour mesurer la distance."
              />
              {!status.canAskAgain ? (
                <Button variant="secondary" onPress={() => void Linking.openSettings()}>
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
          {/* Écran en plein écran modal : sur iOS, ni bouton retour ni geste pour le fermer. */}
          <Button
            variant="ghost"
            disabled={status.kind === 'requesting'}
            onPress={() => router.back()}
          >
            <Text>Retour</Text>
          </Button>
        </View>
      ) : null}

      {stats && session ? (
        <View className="gap-6">
          <View accessibilityLiveRegion="polite" className="items-center gap-2 py-6">
            <Text
              className="font-pixel-bold text-paper text-[48px] leading-[56px]"
              maxFontSizeMultiplier={1.2}
              accessibilityLabel={`Distance : ${formatDistance(stats.distanceM)}`}
            >
              {formatDistance(stats.distanceM)}
            </Text>
            <Text variant="muted">
              {running ? 'GPS actif' : paused ? 'En pause' : 'Sortie terminée'}
            </Text>
          </View>
          <View className="flex-row gap-3">
            <BigStat label="Durée" value={formatDuration(stats.elapsedS)} />
            <BigStat label="Allure" value={formatPace(stats.elapsedS, stats.distanceM)} />
            <BigStat label="D+" value={`${stats.elevationGainM} m`} />
          </View>
          {(status.kind === 'running' || status.kind === 'paused') && !status.background ? (
            <Banner
              tone="error"
              message="Suivi en arrière-plan indisponible sur cette version de l’application : gardez-la ouverte, écran allumé."
            />
          ) : null}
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

      {status.kind === 'recovered' ? (
        <Banner
          tone="success"
          message="Sortie interrompue retrouvée : l’application avait été fermée. Reprenez-la ou enregistrez-la telle quelle."
        />
      ) : null}

      {status.kind === 'recovered' ? (
        <Button size="lg" variant="secondary" onPress={() => void tracker.continueRecovered()}>
          <Text>Reprendre la sortie</Text>
        </Button>
      ) : null}

      {recording ? (
        <>
          <Button
            size="lg"
            variant="secondary"
            accessibilityHint={
              paused
                ? 'Le temps et la distance comptent de nouveau'
                : 'Le temps et la distance ne comptent plus jusqu’à la reprise'
            }
            onPress={paused ? tracker.resume : tracker.pause}
          >
            <Text>{paused ? 'Reprendre' : 'Pause'}</Text>
          </Button>
          <Button
            variant="secondary"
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

      {(status.kind === 'stopped' || status.kind === 'recovered') && stats ? (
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
