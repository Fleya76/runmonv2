import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAuth, useCurrentUser } from '@/features/auth';
import { NotificationSettingsPanel } from '@/features/notifications';
import { Choice } from '@/shared/components/choice';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { commonMessages } from '@/shared/i18n/common';
import { LOCALES } from '@/shared/i18n/locale';
import { type LocalePreference, useLocalePreference } from '@/shared/i18n/locale-preference';
import { useMessages } from '@/shared/i18n/messages';
import { LANGUAGE_NAMES, playerMessages } from '../i18n';
import { usePlayer } from '../player-queries';
import { AnalyticsConsentToggle } from './analytics-consent';
import { PlayerSummary } from './player-summary';

const PREFERENCES: readonly LocalePreference[] = ['system', ...LOCALES];

/** Langue du jeu : celle de l'appareil par défaut, ou une autre, retenue sur l'appareil. */
function LanguagePicker() {
  const t = useMessages(playerMessages).profile;
  const { preference, setPreference } = useLocalePreference();
  return (
    <View className="gap-2">
      <Text variant="h4" role="heading">
        {t.language}
      </Text>
      <View accessibilityRole="radiogroup" className="gap-2">
        {PREFERENCES.map((option) => (
          <Choice
            key={option}
            label={option === 'system' ? t.deviceLanguage : LANGUAGE_NAMES[option]}
            selected={preference === option}
            onPress={() => setPreference(option)}
          />
        ))}
      </View>
    </View>
  );
}

/**
 * Profil, ouvert depuis l'avatar du HUD : bilan du coureur, journal des sorties
 * (import GPX et Strava compris), réglages et déconnexion, sortis du Camp pour
 * qu'il reste un lieu de jeu.
 */
export function PlayerProfile() {
  const router = useRouter();
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const { data: player, error, isPending, refetch } = usePlayer();
  const [signingOut, setSigningOut] = useState(false);
  const t = useMessages(playerMessages).profile;
  const common = useMessages(commonMessages);

  return (
    <View className="gap-6">
      <View className="gap-1">
        <Text variant="micro">{t.runner}</Text>
        <Text variant="h1">{user.displayName}</Text>
      </View>
      {player ? (
        <PlayerSummary player={player} />
      ) : (
        <QueryState
          isPending={isPending}
          error={error}
          onRetry={() => void refetch()}
          loadingLabel={common.loadingProfile}
        />
      )}
      <Button variant="secondary" size="lg" onPress={() => router.push('/activities')}>
        <Text>{t.runLog}</Text>
      </Button>
      {player?.onboarded ? <NotificationSettingsPanel /> : null}
      {player ? <AnalyticsConsentToggle enabled={player.analyticsConsent === true} /> : null}
      <LanguagePicker />
      <Button
        variant="ghost"
        pending={signingOut}
        onPress={() => {
          setSigningOut(true);
          void signOut();
        }}
      >
        <Text>{t.signOut}</Text>
      </Button>
    </View>
  );
}
