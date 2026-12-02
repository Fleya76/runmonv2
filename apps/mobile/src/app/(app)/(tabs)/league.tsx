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
      {/* Le duel d'abord (division, bilan, lancer), puis ses suites ; la saison et l'équipe ensuite. */}
      <LeaguePanel />
      <View className="gap-3">
        <Text variant="h4">Derniers duels</Text>
        <DuelHistory />
      </View>
      <LeagueDefense />
      <SeasonCard />
      <Button variant="secondary" onPress={() => router.push('/crew')}>
        <Text>Mon équipe et le boss de la semaine</Text>
      </Button>
    </Screen>
  );
}
