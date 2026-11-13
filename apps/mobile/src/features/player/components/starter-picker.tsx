import { ApiError } from '@runmon/api-client';
import {
  ELEMENT_LABELS,
  getSpecies,
  STARTER_IDS,
  type StarterId,
  STAT_LABELS,
} from '@runmon/game-core';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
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

export function StarterPicker() {
  const [selected, setSelected] = useState<StarterId | null>(null);
  const choose = useChooseStarter();
  const alreadyDone =
    choose.error instanceof ApiError && choose.error.code === 'PLAYER_ALREADY_ONBOARDED';

  return (
    <View className="gap-6">
      <View className="gap-2">
        <Text variant="h1">Choisissez votre compagnon</Text>
        <Text className="text-muted-foreground">
          Il grandira avec chaque mètre que vous courez ou marchez. Ce choix est définitif.
        </Text>
      </View>

      <View accessibilityRole="radiogroup" className="gap-3">
        {STARTER_IDS.map((id) => {
          const species = getSpecies(id);
          const checked = selected === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              accessibilityLabel={`${species.name}, type ${ELEMENT_LABELS[species.type]}`}
              onPress={() => setSelected(id)}
              className={cn(
                'bg-card active:bg-accent min-h-11 gap-2 rounded-xl border-2 p-4',
                checked ? 'border-primary' : 'border-border',
              )}
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-xl font-bold">{species.name}</Text>
                <Text className="text-muted-foreground">
                  {`${ELEMENT_LABELS[species.type]} · ${STAT_LABELS[species.strongStat].short} forte`}
                </Text>
              </View>
              <Text>{PITCH[id]}</Text>
              <Text variant="muted">{`Inspiré du ${species.animal.toLowerCase()}`}</Text>
            </Pressable>
          );
        })}
      </View>

      {choose.isError ? (
        <Banner
          tone="error"
          message={alreadyDone ? 'Votre starter est déjà choisi.' : describeApiError(choose.error)}
        />
      ) : null}
      <Button
        size="lg"
        disabled={selected === null}
        pending={choose.isPending}
        onPress={() => {
          if (selected) choose.mutate({ speciesId: selected });
        }}
      >
        <Text>
          {selected ? `Partir avec ${getSpecies(selected).name}` : 'Choisissez un starter'}
        </Text>
      </Button>
    </View>
  );
}
