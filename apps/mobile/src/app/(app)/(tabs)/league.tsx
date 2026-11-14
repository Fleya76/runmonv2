import { View } from 'react-native';
import { DuelHistory, LeagueDefense, LeaguePanel } from '@/features/league';
import { Screen } from '@/shared/components/screen';
import { Text } from '@/shared/components/ui/text';

export default function LeagueScreen() {
  return (
    <Screen>
      <Text variant="muted">
        Défiez l’équipe d’un autre joueur, d’où que vous soyez : pas besoin de sortir courir.
      </Text>
      <LeaguePanel />
      <LeagueDefense />
      <View className="gap-3">
        <Text variant="large" role="heading">
          Derniers duels
        </Text>
        <DuelHistory />
      </View>
    </Screen>
  );
}
