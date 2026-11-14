import { useRouter } from 'expo-router';
import { Play } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth, useCurrentUser } from '@/features/auth';
import { ActiveCreature } from '@/features/creatures';
import { PendingDrops } from '@/features/drops';
import { MissionList } from '@/features/missions';
import { PlayerSummary, usePlayer } from '@/features/player';
import { SiegesToPlay } from '@/features/territory';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useColors } from '@/shared/lib/theme';

export default function HomeScreen() {
  const router = useRouter();
  const colors = useColors();
  const queryClient = useQueryClient();
  const user = useCurrentUser();
  const { signOut } = useAuth();
  const { data: player } = usePlayer();
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries();
    setRefreshing(false);
  };

  return (
    <ScrollView
      className="bg-background"
      contentContainerClassName="gap-6 p-6"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void refresh()}
          tintColor={colors.primary}
        />
      }
    >
      <Text variant="h1">{`Bonjour ${user.displayName}`}</Text>
      {player ? <PlayerSummary player={player} /> : null}

      <View className="gap-3">
        <Text variant="large" role="heading">
          Créature active
        </Text>
        <ActiveCreature />
      </View>

      <Button size="lg" onPress={() => router.push('/run')}>
        <Play size={18} color={colors.primaryForeground} aria-hidden />
        <Text>Commencer une sortie</Text>
      </Button>

      <MissionList />
      <PendingDrops />
      <SiegesToPlay />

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
    </ScrollView>
  );
}
