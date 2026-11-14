import { Tabs } from 'expo-router';
import { Footprints, Home, MapIcon, PawPrint, Swords } from 'lucide-react-native';
import { useColors } from '@/shared/lib/theme';

export default function TabsLayout() {
  const colors = useColors();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Accueil',
          tabBarIcon: ({ color, size }) => <Home color={color} size={size} aria-hidden />,
        }}
      />
      <Tabs.Screen
        name="creatures"
        options={{
          title: 'Créatures',
          tabBarIcon: ({ color, size }) => <PawPrint color={color} size={size} aria-hidden />,
        }}
      />
      <Tabs.Screen
        name="league"
        options={{
          title: 'Ligue',
          tabBarIcon: ({ color, size }) => <Swords color={color} size={size} aria-hidden />,
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Carte',
          tabBarIcon: ({ color, size }) => <MapIcon color={color} size={size} aria-hidden />,
        }}
      />
      <Tabs.Screen
        name="activities"
        options={{
          title: 'Sorties',
          tabBarIcon: ({ color, size }) => <Footprints color={color} size={size} aria-hidden />,
        }}
      />
    </Tabs>
  );
}
