import { Tabs } from 'expo-router';
import { type GameTab, GameTabBar } from '@/shared/components/game-tab-bar';

/**
 * Onglets du jeu (docs/design/direction-artistique.md § 3) : Camp, Créatures,
 * bouton central COURIR, Carte, Arène. Les noms de routes ne changent pas
 * (`/league`, `/map`) : les liens des notifications restent valides.
 */
const TABS: readonly GameTab[] = [
  { name: 'index', label: 'Camp', icon: 'camp' },
  { name: 'creatures', label: 'Créatures', icon: 'paw' },
  { name: 'map', label: 'Carte', icon: 'hex' },
  { name: 'league', label: 'Arène', icon: 'sword' },
];

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => (
        <GameTabBar
          {...props}
          tabs={TABS}
          action={{ href: '/run', label: 'Courir : commencer une sortie' }}
        />
      )}
    >
      <Tabs.Screen name="index" options={{ title: 'Camp' }} />
      <Tabs.Screen name="creatures" options={{ title: 'Créatures' }} />
      <Tabs.Screen name="map" options={{ title: 'Carte' }} />
      <Tabs.Screen name="league" options={{ title: 'Arène' }} />
    </Tabs>
  );
}
