import * as Haptics from 'expo-haptics';
import { type Href, type Tabs, useRouter } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelOutline } from '@/shared/components/pixel-frame';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { navigationMessages } from '@/shared/i18n/navigation';
import type { PixelIconName } from '@/shared/lib/pixel-art';
import { cn } from '@/shared/lib/utils';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

export interface GameTab {
  name: string;
  label: string;
  icon: PixelIconName;
}

/**
 * Barre d'onglets du jeu (docs/design/direction-artistique.md § 3) : deux onglets,
 * le bouton central COURIR surélevé, deux onglets. COURIR n'est pas un onglet :
 * il ouvre la sortie en plein écran (`action`).
 */
export function GameTabBar({
  state,
  emitter,
  navigateToTab,
  tabs,
  action,
}: TabBarProps & { tabs: readonly GameTab[]; action: { href: Href; label: string } }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const half = Math.ceil(tabs.length / 2);
  const t = useMessages(navigationMessages);

  const renderTab = (tab: GameTab) => {
    const index = state.routes.findIndex((route) => route.name === tab.name);
    const route = state.routes[index];
    if (!route) return null;
    const focused = state.index === index;
    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) {
        void Haptics.selectionAsync();
        navigateToTab(route.key);
      }
    };
    return (
      <Pressable
        key={tab.name}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={tab.label}
        onPress={onPress}
        className="min-h-14 flex-1 items-center justify-end gap-1 active:opacity-70"
      >
        <View className={cn('h-1 w-6', focused ? 'bg-ember' : 'bg-transparent')} />
        <View className={focused ? 'opacity-100' : 'opacity-60'}>
          <GameIcon name={tab.icon} size={24} />
        </View>
        <Text
          variant="small"
          className={cn('text-xs', focused ? 'text-ember-light' : 'text-night-400')}
          // « Campamento » (es) remplit presque l'onglet : le libellé rétrécit plutôt que de passer à la ligne.
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
        >
          {tab.label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View
      accessibilityRole="tablist"
      className="bg-night-800 border-night-950 flex-row items-end border-t-2 px-2"
      style={{ paddingBottom: Math.max(insets.bottom, 8) }}
    >
      <View pointerEvents="none" className="bg-night-600 absolute left-0 right-0 top-0 h-0.5" />
      {tabs.slice(0, half).map(renderTab)}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={action.label}
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          router.push(action.href);
        }}
        className="-mt-5 mx-2"
      >
        {({ pressed }) => (
          // Toujours une classe `translate-y-*` dès le premier rendu : voir Button (ui/button.tsx).
          <View className={cn('p-0.5', pressed ? 'translate-y-1' : 'mb-1 translate-y-0')}>
            <PixelOutline className="bg-night-950" />
            {pressed ? null : (
              <View className="bg-night-950 absolute -bottom-1 left-0.5 right-0.5 h-1" />
            )}
            <View
              className={cn(
                'bg-ember border-l-ember-light border-t-ember-light border-r-ember-dark border-b-ember-dark h-16 w-16 items-center justify-center border-l-2 border-r-2 border-t-2',
                pressed ? 'border-b-2' : 'border-b-4',
              )}
            >
              <GameIcon name="shoe" size={36} />
              {/* 12 dp (DA § 2.3) ; ne rétrécit que si le libellé ne tient pas dans le bouton. */}
              <Text
                variant="micro"
                className="text-night-950"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {t.run}
              </Text>
            </View>
          </View>
        )}
      </Pressable>
      {tabs.slice(half).map(renderTab)}
    </View>
  );
}
