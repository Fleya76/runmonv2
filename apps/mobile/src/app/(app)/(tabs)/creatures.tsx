import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { BestiaryGrid, CreatureList } from '@/features/creatures';
import { HudBar } from '@/features/player';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { navigationMessages } from '@/shared/i18n/navigation';
import { cn } from '@/shared/lib/utils';

const VIEWS = ['collection', 'bestiary'] as const;
type CreaturesView = (typeof VIEWS)[number];

/** Onglet Créatures : la collection du joueur, ou le Bestiaire de toutes les espèces. */
export default function CreaturesScreen() {
  const [view, setView] = useState<CreaturesView>('collection');
  const t = useMessages(navigationMessages);
  return (
    <View className="bg-background flex-1">
      <HudBar title={t.tabs.creatures} />
      <View accessibilityRole="tablist" className="flex-row gap-2 px-4 pt-3">
        {VIEWS.map((item) => {
          const selected = view === item;
          return (
            <Pressable
              key={item}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setView(item)}
              className="flex-1 active:opacity-80"
            >
              <PixelFrame
                variant="panel"
                ring={selected ? 'ember' : 'none'}
                contentClassName={cn(
                  'min-h-11 items-center justify-center',
                  selected && 'bg-night-600',
                )}
              >
                <Text variant="label" className={selected ? 'text-ember-light' : 'text-night-200'}>
                  {t.creatureViews[item]}
                </Text>
              </PixelFrame>
            </Pressable>
          );
        })}
      </View>
      {view === 'collection' ? <CreatureList /> : <BestiaryGrid />}
    </View>
  );
}
