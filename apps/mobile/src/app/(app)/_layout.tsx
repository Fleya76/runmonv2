import { Stack } from 'expo-router';
import { View } from 'react-native';
import { usePushNotifications } from '@/features/notifications';
import { usePlayer } from '@/features/player';
import { QueryState } from '@/shared/components/query-state';
import { useGameScreenOptions } from '@/shared/lib/screen-options';

/**
 * Tant que le starter n'est pas choisi, seul l'onboarding est accessible.
 * L'API reste seule juge : elle refuse les sorties d'un joueur sans starter.
 */
export default function AppLayout() {
  const { data: player, error, isPending, refetch } = usePlayer();
  const screenOptions = useGameScreenOptions();
  // Après l'onboarding seulement : les écrans visés par les notifications en dépendent.
  usePushNotifications(player?.onboarded === true);

  if (!player) {
    return (
      <View className="bg-background flex-1 justify-center p-6">
        <QueryState
          isPending={isPending}
          error={error}
          onRetry={() => void refetch()}
          loadingLabel="Chargement du profil"
        />
      </View>
    );
  }

  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Protected guard={player.onboarded} redirectTo="/onboarding">
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="run" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="activity/[activityId]" options={{ title: 'Sortie' }} />
        <Stack.Screen name="creature/[creatureId]" options={{ title: 'Créature' }} />
        <Stack.Screen name="species/[speciesId]" options={{ title: 'Bestiaire' }} />
        <Stack.Screen name="battle/[battleId]" options={{ title: 'Combat' }} />
        <Stack.Screen
          name="battle-guide/[battleId]"
          options={{ title: 'Aide et journal', presentation: 'modal' }}
        />
        <Stack.Screen name="zones" options={{ title: 'Mes zones' }} />
        <Stack.Screen name="crew" options={{ title: 'Mon équipe' }} />
        <Stack.Screen name="join-crew" options={{ title: 'Invitation' }} />
        <Stack.Screen name="profile" options={{ title: 'Profil' }} />
        <Stack.Screen name="activities" options={{ title: 'Mes sorties' }} />
        <Stack.Screen name="strava" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!player.onboarded} redirectTo="/">
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}
