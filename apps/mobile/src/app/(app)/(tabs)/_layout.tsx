import { Tabs } from 'expo-router';
import { type GameTab, GameTabBar } from '@/shared/components/game-tab-bar';
import { useMessages } from '@/shared/i18n/messages';
import { navigationMessages } from '@/shared/i18n/navigation';

/**
 * Onglets du jeu (docs/design/direction-artistique.md § 3) : Camp, Créatures,
 * bouton central COURIR, Carte, Arène. Les noms de routes ne changent pas
 * (`/league`, `/map`) : les liens des notifications restent valides.
 */
export default function TabsLayout() {
  const t = useMessages(navigationMessages);
  const tabs: readonly GameTab[] = [
    { name: 'index', label: t.tabs.camp, icon: 'camp' },
    { name: 'creatures', label: t.tabs.creatures, icon: 'paw' },
    { name: 'map', label: t.tabs.map, icon: 'hex' },
    { name: 'league', label: t.tabs.arena, icon: 'sword' },
  ];
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <GameTabBar {...props} tabs={tabs} action={{ href: '/run', label: t.runAction }} />
      )}
    >
      <Tabs.Screen name="index" options={{ title: t.tabs.camp }} />
      <Tabs.Screen name="creatures" options={{ title: t.tabs.creatures }} />
      <Tabs.Screen name="map" options={{ title: t.tabs.map }} />
      <Tabs.Screen name="league" options={{ title: t.tabs.arena }} />
    </Tabs>
  );
}
