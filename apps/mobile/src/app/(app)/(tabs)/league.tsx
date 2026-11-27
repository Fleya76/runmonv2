import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { DuelHistory, LeagueDefense, LeaguePanel } from '@/features/league';
import { HudBar } from '@/features/player';
import { SeasonCard } from '@/features/season';
import { Screen } from '@/shared/components/screen';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';

export default function LeagueScreen() {
  const router = useRouter();
  return (
    <Screen inTabs header={<HudBar title="Arène" />}>
      <LeaguePanel />
      <SeasonCard />
      <LeagueDefense />
      <Button variant="secondary" onPress={() => router.push('/crew')}>
        <Text>Mon équipe et le boss de la semaine</Text>
      </Button>
      <View className="gap-3">
        <Text variant="large" role="heading">
          Derniers duels
        </Text>
        <DuelHistory />
      </View>
    </Screen>
  );
}
