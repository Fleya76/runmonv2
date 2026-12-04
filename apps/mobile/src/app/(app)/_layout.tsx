import { Stack } from 'expo-router';
import { View } from 'react-native';
import { usePushNotifications } from '@/features/notifications';
import { usePlayer } from '@/features/player';
import { QueryState } from '@/shared/components/query-state';
import { commonMessages } from '@/shared/i18n/common';
import { useMessages } from '@/shared/i18n/messages';
import { navigationMessages } from '@/shared/i18n/navigation';
import { useGameScreenOptions } from '@/shared/lib/screen-options';

/**
 * Tant que le starter n'est pas choisi, seul l'onboarding est accessible.
 * L'API reste seule juge : elle refuse les sorties d'un joueur sans starter.
 */
export default function AppLayout() {
  const { data: player, error, isPending, refetch } = usePlayer();
  const screenOptions = useGameScreenOptions();
  const common = useMessages(commonMessages);
  const { screens } = useMessages(navigationMessages);
  // Après l'onboarding seulement : les écrans visés par les notifications en dépendent.
  usePushNotifications(player?.onboarded === true);

  if (!player) {
    return (
      <View className="bg-background flex-1 justify-center p-6">
        <QueryState
          isPending={isPending}
          error={error}
          onRetry={() => void refetch()}
          loadingLabel={common.loadingProfile}
        />
      </View>
    );
  }

  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Protected guard={player.onboarded} redirectTo="/onboarding">
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="run" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="activity/[activityId]" options={{ title: screens.activity }} />
        <Stack.Screen name="creature/[creatureId]" options={{ title: screens.creature }} />
        <Stack.Screen name="species/[speciesId]" options={{ title: screens.species }} />
        <Stack.Screen name="battle/[battleId]" options={{ title: screens.battle }} />
        <Stack.Screen
          name="battle-guide/[battleId]"
          options={{ title: screens.battleGuide, presentation: 'modal' }}
        />
        <Stack.Screen name="zones" options={{ title: screens.zones }} />
        <Stack.Screen name="crew" options={{ title: screens.crew }} />
        <Stack.Screen name="join-crew" options={{ title: screens.joinCrew }} />
        <Stack.Screen name="profile" options={{ title: screens.profile }} />
        <Stack.Screen name="activities" options={{ title: screens.activities }} />
        <Stack.Screen name="strava" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!player.onboarded} redirectTo="/">
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}
