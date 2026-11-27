import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { BestiaryGrid, CreatureList } from '@/features/creatures';
import { HudBar } from '@/features/player';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Text } from '@/shared/components/ui/text';
import { cn } from '@/shared/lib/utils';

const VIEWS = ['collection', 'bestiary'] as const;
type CreaturesView = (typeof VIEWS)[number];
const VIEW_LABELS: Record<CreaturesView, string> = {
  collection: 'Collection',
  bestiary: 'Bestiaire',
};

/** Onglet Créatures : la collection du joueur, ou le Bestiaire de toutes les espèces. */
export default function CreaturesScreen() {
  const [view, setView] = useState<CreaturesView>('collection');
  return (
    <View className="bg-background flex-1">
      <HudBar title="Créatures" />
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
                  {VIEW_LABELS[item]}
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
