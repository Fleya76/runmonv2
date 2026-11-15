import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { DuelHistory, LeagueDefense, LeaguePanel } from '@/features/league';
import { SeasonCard } from '@/features/season';
import { Screen } from '@/shared/components/screen';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';

export default function LeagueScreen() {
  const router = useRouter();
  return (
    <Screen>
      <Text variant="muted">
        Défiez l’équipe d’un autre joueur, d’où que vous soyez : pas besoin de sortir courir.
      </Text>
      <LeaguePanel />
      <SeasonCard />
      <LeagueDefense />
      <Button variant="outline" onPress={() => router.push('/crew')}>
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
