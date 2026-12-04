import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { DuelHistory, LeagueDefense, LeaguePanel } from '@/features/league';
import { HudBar } from '@/features/player';
import { SeasonCard } from '@/features/season';
import { Screen } from '@/shared/components/screen';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { navigationMessages } from '@/shared/i18n/navigation';

export default function LeagueScreen() {
  const router = useRouter();
  const t = useMessages(navigationMessages);
  return (
    <Screen inTabs header={<HudBar title={t.tabs.arena} />}>
      {/* Le duel d'abord (division, bilan, lancer), puis ses suites ; la saison et l'équipe ensuite. */}
      <LeaguePanel />
      <View className="gap-3">
        <Text variant="h4">{t.lastDuels}</Text>
        <DuelHistory />
      </View>
      <LeagueDefense />
      <SeasonCard />
      <Button variant="secondary" onPress={() => router.push('/crew')}>
        <Text>{t.crewAndBoss}</Text>
      </Button>
    </Screen>
  );
}
