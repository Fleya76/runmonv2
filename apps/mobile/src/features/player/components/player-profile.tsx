import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAuth, useCurrentUser } from '@/features/auth';
import { NotificationSettingsPanel } from '@/features/notifications';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { usePlayer } from '../player-queries';
import { AnalyticsConsentToggle } from './analytics-consent';
import { PlayerSummary } from './player-summary';

/**
 * Profil, ouvert depuis l'avatar du HUD : bilan du coureur, journal des sorties
 * (import GPX et Strava compris) et déconnexion, sortis du Camp pour qu'il reste
 * un lieu de jeu.
 */
export function PlayerProfile() {
  const router = useRouter();
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const { data: player, error, isPending, refetch } = usePlayer();
  const [signingOut, setSigningOut] = useState(false);

  return (
    <View className="gap-6">
      <View className="gap-1">
        <Text variant="micro">Coureur</Text>
        <Text variant="h1">{user.displayName}</Text>
      </View>
      {player ? (
        <PlayerSummary player={player} />
      ) : (
        <QueryState
          isPending={isPending}
          error={error}
          onRetry={() => void refetch()}
          loadingLabel="Chargement du profil"
        />
      )}
      <Button variant="secondary" size="lg" onPress={() => router.push('/activities')}>
        <Text>Journal des sorties</Text>
      </Button>
      {player?.onboarded ? <NotificationSettingsPanel /> : null}
      {player ? <AnalyticsConsentToggle enabled={player.analyticsConsent === true} /> : null}
      <Button
        variant="ghost"
        pending={signingOut}
        onPress={() => {
          setSigningOut(true);
          void signOut();
        }}
      >
        <Text>Se déconnecter</Text>
      </Button>
    </View>
  );
}
