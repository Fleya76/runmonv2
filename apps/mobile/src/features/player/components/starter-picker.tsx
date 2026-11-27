import { ApiError } from '@runmon/api-client';
import {
  ELEMENT_LABELS,
  getSpecies,
  STARTER_IDS,
  type StarterId,
  STAT_LABELS,
} from '@runmon/game-core';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { Banner } from '@/shared/components/banner';
import { CreatureAvatar } from '@/shared/components/creature-avatar';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { TypeBadge } from '@/shared/components/type-badge';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { describeApiError } from '@/shared/lib/form-errors';
import { useStepBob } from '@/shared/lib/use-step-bob';
import { cn } from '@/shared/lib/utils';
import { useChooseStarter } from '../player-queries';

/** Descriptions centrées sur la stat forte de chaque starter (Bestiaire). */
const PITCH: Record<StarterId, string> = {
  flamorce:
    'Une salamandre au tempérament de feu. Forte en attaque : les sorties vallonnées la rendent redoutable.',
  aquajet:
    'Un jeune castor bâtisseur, solide en défense. Il récompense la régularité : sortez souvent, il tiendra bon.',
  florace:
    'Un hérisson des sous-bois, plein d’endurance. Chaque kilomètre le rend plus résistant, surtout en trail.',
};

/** Le starter choisi, en grand, sur le fond de son type. */
function Showcase({ id }: { id: StarterId }) {
  const species = getSpecies(id);
  const bob = useStepBob();
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: bob.get() }] }));
  return (
    <PixelFrame
      variant="tile"
      raised
      contentClassName={cn(
        'h-60 items-center justify-end overflow-hidden pb-3',
        ELEMENT_STYLE[species.type].shadeClass,
      )}
    >
      <View className="bg-night-950/40 absolute bottom-5 h-4 w-40" />
      <Animated.View style={motion}>
        <CreatureAvatar speciesId={id} size={192} />
      </Animated.View>
      <View className="absolute left-2 top-2">
        <TypeBadge type={species.type} />
      </View>
    </PixelFrame>
  );
}

/**
 * Choix du compagnon (docs/design/direction-artistique.md § 10) : les trois
 * starters en tuiles, celui choisi en grand avec sa présentation en parchemin.
 */
export function StarterPicker() {
  const [selected, setSelected] = useState<StarterId>(STARTER_IDS[0]);
  const choose = useChooseStarter();
  const alreadyDone =
    choose.error instanceof ApiError && choose.error.code === 'PLAYER_ALREADY_ONBOARDED';
  const species = getSpecies(selected);

  // Le starter est présélectionné pour l'aperçu : le choix, définitif, se confirme.
  const confirm = () =>
    Alert.alert(`Partir avec ${species.name} ?`, 'Ce choix est définitif.', [
      { text: 'Réfléchir encore', style: 'cancel' },
      { text: `Choisir ${species.name}`, onPress: () => choose.mutate({ speciesId: selected }) },
    ]);

  return (
    <View className="gap-5">
      <View className="gap-1">
        <Text variant="micro">Bienvenue, coureur</Text>
        <Text variant="h1">Choisissez votre compagnon</Text>
        <Text className="text-muted-foreground">
          Il grandira avec chaque mètre que vous courez ou marchez. Ce choix est définitif.
        </Text>
      </View>

      <Showcase id={selected} />

      <View accessibilityRole="radiogroup" className="flex-row gap-3">
        {STARTER_IDS.map((id) => {
          const option = getSpecies(id);
          const checked = selected === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              accessibilityLabel={`${option.name}, type ${ELEMENT_LABELS[option.type]}`}
              onPress={() => setSelected(id)}
              className="flex-1 active:opacity-80"
            >
              <PixelFrame
                variant="tile"
                ring={checked ? 'ember' : 'stone'}
                raised
                contentClassName={cn('items-center pb-2 pt-1', checked && 'bg-night-600')}
              >
                <CreatureAvatar speciesId={id} size={64} />
                <Text
                  variant="label"
                  numberOfLines={1}
                  className={checked ? 'text-ember-light' : 'text-paper'}
                >
                  {option.name}
                </Text>
              </PixelFrame>
            </Pressable>
          );
        })}
      </View>

      <PixelFrame variant="paper" raised contentClassName="gap-2 p-4">
        <View className="flex-row items-baseline justify-between gap-2">
          <Text className="font-pixel-bold text-ink text-xl">{species.name}</Text>
          <Text variant="micro" className="text-ink">
            {`${STAT_LABELS[species.strongStat].short} forte`}
          </Text>
        </View>
        <Text className="text-ink">{PITCH[selected]}</Text>
        <Text className="text-ink text-sm opacity-70">{`Inspiré du ${species.animal.toLowerCase()}`}</Text>
      </PixelFrame>

      {choose.isError ? (
        <Banner
          tone="error"
          message={alreadyDone ? 'Votre starter est déjà choisi.' : describeApiError(choose.error)}
        />
      ) : null}
      <Button size="lg" pending={choose.isPending} onPress={confirm}>
        <Text>{`Partir avec ${species.name}`}</Text>
      </Button>
    </View>
  );
}
