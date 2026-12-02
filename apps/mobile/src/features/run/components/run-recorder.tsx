import type { ActivityKind } from '@runmon/contracts';
import { Stack, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { CreatureAvatar, useCreatures } from '@/features/creatures';
import { Banner } from '@/shared/components/banner';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Screen } from '@/shared/components/screen';
import { Choice } from '@/shared/components/choice';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { formatDistance, formatDuration, formatPace } from '@/shared/lib/format';
import { useStepBob } from '@/shared/lib/use-step-bob';
import { cn } from '@/shared/lib/utils';
import type { GpsReadiness } from '../gps-readiness';
import { useSubmitActivity } from '../run-queries';
import { liveStats, suggestedKind } from '../run-session';
import { useRunCues } from '../use-run-cues';
import { useRunTracker } from '../use-run-tracker';
import { useVoiceCues } from '../use-voice-cues';

const KINDS: { value: ActivityKind; label: string }[] = [
  { value: 'run', label: 'Course' },
  { value: 'walk', label: 'Marche' },
];

/**
 * Chiffre lu en courant, d'un coup d'œil : grand, contrasté, sur une ligne (la
 * police rétrécit plutôt que de couper « 1:02:45 »). Lu d'un bloc par les
 * lecteurs d'écran (« Durée : 12:34 »).
 */
function BigStat({ label, value }: { label: string; value: string }) {
  return (
    <PixelFrame
      variant="panel"
      accessible
      accessibilityLabel={`${label} : ${value}`}
      className="flex-1"
      contentClassName="items-center gap-0.5 px-1 py-2"
    >
      <Text variant="number" className="text-paper text-xl" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="micro">{label}</Text>
    </PixelFrame>
  );
}

/** État du suivi : couleur et mot, jamais la couleur seule (DA § 2.2). */
const TRACKING_STATE = {
  running: { label: 'GPS actif', className: 'text-leaf' },
  paused: { label: 'En pause', className: 'text-gold' },
  finished: { label: 'Sortie terminée', className: 'text-night-200' },
} as const;

/**
 * Course ou marche, choisi à la fin : présélectionné d'après l'allure, pour que
 * le départ ne demande aucune décision et qu'un coureur ne perde pas de VIT par erreur.
 */
function KindPicker({
  value,
  onChange,
}: {
  value: ActivityKind;
  onChange: (kind: ActivityKind) => void;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Type de sortie"
      className="flex-row gap-3"
    >
      {KINDS.map((option) => (
        <Pressable
          key={option.value}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === option.value }}
          onPress={() => onChange(option.value)}
          className="flex-1 active:opacity-80"
        >
          <PixelFrame
            variant="panel"
            ring={value === option.value ? 'ember' : 'none'}
            raised
            contentClassName={cn(
              'min-h-11 items-center justify-center',
              value === option.value && 'bg-night-600',
            )}
          >
            <Text
              variant="label"
              className={value === option.value ? 'text-ember-light' : 'text-paper'}
            >
              {option.label}
            </Text>
          </PixelFrame>
        </Pressable>
      ))}
    </View>
  );
}

/** Bouton de départ selon le GPS : on attend une position précise, sans jamais bloquer. */
const START_LABEL: Record<GpsReadiness, string> = {
  searching: 'Recherche du GPS…',
  weak: 'Démarrer quand même',
  ready: 'Démarrer',
};

/** État du GPS avant le départ, annoncé aux lecteurs d'écran quand il change. */
const READINESS_STATE: Record<GpsReadiness, { label: string; className: string }> = {
  searching: { label: 'Recherche du GPS…', className: 'text-night-200' },
  weak: { label: 'Signal GPS faible', className: 'text-gold' },
  ready: { label: 'GPS prêt', className: 'text-leaf' },
};

/**
 * La créature active court avec le joueur : elle trottine plus vite pendant la
 * sortie, en petit (`compact`) pour laisser la distance en haut de l'écran.
 */
function Companion({ running, compact }: { running: boolean; compact: boolean }) {
  const active = useCreatures().data?.find((creature) => creature.isActive);
  const bob = useStepBob(compact ? 2 : running ? 6 : 3, running ? 180 : 500);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: bob.get() }] }));
  if (!active) return null;
  return (
    <Animated.View style={motion} className="items-center">
      <CreatureAvatar speciesId={active.speciesId} size={compact ? 64 : 128} />
    </Animated.View>
  );
}

/**
 * `stake` : l'enjeu principal de la sortie (« Flammèche : niveau 8 dans 2,4 km »),
 * montré avant le départ ; `null` tant qu'il n'est pas connu.
 */
export function RunRecorder({ stake }: { stake: string | null }) {
  const router = useRouter();
  const tracker = useRunTracker();
  const submit = useSubmitActivity();
  /** Choix du joueur à la fin ; sans choix, la nature proposée d'après l'allure. */
  const [kindChoice, setKindChoice] = useState<ActivityKind | null>(null);
  const { status, session } = tracker;
  const stats = session ? liveStats(session, tracker.now) : null;
  const kind = kindChoice ?? (stats ? suggestedKind(stats.distanceM, stats.elapsedS) : 'run');
  const running = status.kind === 'running';
  const paused = status.kind === 'paused';
  /** Sortie en cours, en pause ou non : pas de retour arrière ni d'abandon par geste. */
  const recording = running || paused;
  const voice = useVoiceCues();
  useRunCues(running && stats ? stats.distanceM : null, stats?.elapsedS ?? 0, voice.enabled);
  const voiceToggle = (
    <Choice
      role="switch"
      label="Annonces vocales"
      selected={voice.enabled}
      onPress={() => voice.setEnabled(!voice.enabled)}
    />
  );

  const send = () => {
    if (!session) return;
    submit.mutate(
      {
        clientId: session.clientId,
        kind,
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

  const setup =
    status.kind === 'idle' ||
    status.kind === 'requesting' ||
    status.kind === 'denied' ||
    status.kind === 'services-off';
  /** Autorisation refusée ou localisation coupée : on relance le préchauffage, pas la sortie. */
  const blocked = status.kind === 'denied' || status.kind === 'services-off';
  const { readiness } = tracker;
  const finished = (status.kind === 'stopped' || status.kind === 'recovered') && stats !== null;
  const trackingState = running ? 'running' : paused ? 'paused' : 'finished';

  /**
   * Commandes ancrées sous le pouce, hors du défilement : un avertissement qui
   * apparaît pendant la sortie ne les déplace jamais.
   */
  const controls = setup ? (
    <>
      <Button
        size="lg"
        pending={status.kind === 'requesting' || readiness === 'searching'}
        onPress={blocked ? () => void tracker.warmUp() : () => void tracker.start('run')}
      >
        <Text>{blocked ? 'Réessayer' : START_LABEL[readiness ?? 'ready']}</Text>
      </Button>
      {/* Écran en plein écran modal : sur iOS, ni bouton retour ni geste pour le fermer. */}
      <Button variant="ghost" disabled={status.kind === 'requesting'} onPress={() => router.back()}>
        <Text>Retour</Text>
      </Button>
    </>
  ) : recording ? (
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
      {voiceToggle}
      <Button size="lg" onPress={confirmStop}>
        <Text>Terminer</Text>
      </Button>
    </>
  ) : finished ? (
    <>
      {status.kind === 'recovered' ? (
        <Button size="lg" variant="secondary" onPress={() => void tracker.continueRecovered()}>
          <Text>Reprendre la sortie</Text>
        </Button>
      ) : null}
      {stats.tooShort ? null : (
        <Button size="lg" pending={submit.isPending} onPress={send}>
          <Text>{submit.isError ? 'Renvoyer la sortie' : 'Enregistrer la sortie'}</Text>
        </Button>
      )}
      <Button
        variant="ghost"
        disabled={submit.isPending}
        onPress={stats.tooShort ? () => router.back() : confirmDiscard}
      >
        <Text>{stats.tooShort ? 'Retour' : 'Abandonner'}</Text>
      </Button>
    </>
  ) : null;

  return (
    <Screen footer={controls}>
      {/* Pas de retour arrière accidentel pendant l'enregistrement ou l'envoi. */}
      <Stack.Screen
        options={{
          title: recording ? 'Sortie en cours' : 'Nouvelle sortie',
          headerBackVisible: !recording && session === null,
          gestureEnabled: !recording && session === null,
        }}
      />
      {/* En sortie, le compagnon se fait petit : la distance reste en haut de l'écran. */}
      {/* GPS prêt : le compagnon trottine déjà, prêt à partir. */}
      <Companion running={running || readiness === 'ready'} compact={session !== null} />

      {setup ? (
        <View className="gap-4">
          {stake ? (
            <Text variant="label" className="text-ember-light text-center">
              {stake}
            </Text>
          ) : null}
          <Text className="text-muted-foreground">
            Vous pouvez verrouiller l’écran et ranger le téléphone : la distance est mesurée par le
            GPS, puis vérifiée par le serveur.
          </Text>
          {voiceToggle}
          {readiness ? (
            <Text
              variant="micro"
              accessibilityLiveRegion="polite"
              className={cn('text-center text-sm', READINESS_STATE[readiness].className)}
            >
              {READINESS_STATE[readiness].label}
            </Text>
          ) : null}
          {readiness === 'weak' ? (
            <Banner
              tone="warning"
              message="Le signal est faible : les premiers mètres risquent de ne pas compter."
            />
          ) : null}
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
        </View>
      ) : null}

      {stats && session ? (
        <View className="gap-4">
          <View className="items-center gap-2 py-2">
            {/* Pas de région live ici : la distance change à chaque position GPS (les annonces
                vocales la donnent par palier) ; seul le changement d'état est annoncé. */}
            <Text
              className="font-pixel-bold text-paper text-[48px] leading-[56px]"
              maxFontSizeMultiplier={1.2}
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLabel={`Distance : ${formatDistance(stats.distanceM)}`}
            >
              {formatDistance(stats.distanceM)}
            </Text>
            <Text
              variant="micro"
              accessibilityLiveRegion="polite"
              className={cn('text-sm', TRACKING_STATE[trackingState].className)}
            >
              {TRACKING_STATE[trackingState].label}
            </Text>
          </View>
          <View className="flex-row gap-3">
            <BigStat label="Durée" value={formatDuration(stats.elapsedS)} />
            <BigStat label="Allure" value={formatPace(stats.elapsedS, stats.distanceM)} />
            <BigStat label="Dénivelé" value={`${stats.elevationGainM} m`} />
          </View>
          {(status.kind === 'running' || status.kind === 'paused') && !status.background ? (
            <Banner
              tone="warning"
              message="Suivi en arrière-plan indisponible sur cette version de l’application : gardez-la ouverte, écran allumé."
            />
          ) : null}
          {session.mockedPoints > 0 ? (
            <Banner
              tone="warning"
              message="Position simulée détectée : ces points ne sont pas comptés."
            />
          ) : null}
          {stats.tooFast ? (
            <Banner
              tone="warning"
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

      {finished && !stats.tooShort ? <KindPicker value={kind} onChange={setKindChoice} /> : null}

      {finished && stats.tooShort ? (
        <Banner tone="error" message="Sortie trop courte pour être enregistrée." />
      ) : null}
      {finished && !stats.tooShort && submit.isError ? (
        <Banner
          tone="error"
          message={`${describeApiError(submit.error)} Votre sortie est conservée : renvoyez-la quand vous voulez, elle ne sera comptée qu’une fois.`}
        />
      ) : null}
    </Screen>
  );
}
