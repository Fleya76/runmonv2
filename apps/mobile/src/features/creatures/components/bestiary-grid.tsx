import { ELEMENT_TYPES, type ElementType } from '@runmon/game-core';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { CreatureAvatar } from '@/shared/components/creature-avatar';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ProgressBar } from '@/shared/components/progress-bar';
import { QueryState } from '@/shared/components/query-state';
import { Text } from '@/shared/components/ui/text';
import { gameVocabulary } from '@/shared/i18n/game';
import { pick, useMessages } from '@/shared/i18n/messages';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { RARITY_STYLE } from '@/shared/lib/rarity-style';
import { useColors } from '@/shared/lib/theme';
import {
  BESTIARY_FILTERS,
  type BestiaryEntry,
  bestiaryCounts,
  bestiaryEntries,
  type BestiaryFilter,
} from '../bestiary';
import { useBestiary } from '../creatures-queries';
import { creatureMessages } from '../i18n';
import { FilterChip } from './filter-chip';

const COLUMNS = 3;

export function speciesHref(speciesId: string): Href {
  return { pathname: '/species/[speciesId]', params: { speciesId } };
}

function entryLabel(entry: BestiaryEntry): string {
  const { species, number, status } = entry;
  const t = pick(creatureMessages).tile;
  const vocabulary = gameVocabulary();
  const type = vocabulary.elements[species.type];
  if (status === 'unknown') return t.unknown(number, type);
  return [
    number,
    species.name,
    type,
    status === 'caught' ? vocabulary.rarities[species.rarity] : null,
    status === 'caught' ? t.caught : t.seen,
  ]
    .filter(Boolean)
    .join(', ');
}

/**
 * Case du Bestiaire, en trois états : capturée (sprite, cadre de rareté, nom),
 * vue (silhouette, nom), inconnue (silhouette creusée, « ??? »).
 */
function BestiaryTile({ entry }: { entry: BestiaryEntry }) {
  const router = useRouter();
  const { species, number, status } = entry;
  const caught = status === 'caught';
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={entryLabel(entry)}
      onPress={() => router.push(speciesHref(species.id))}
      className="flex-1 active:opacity-80"
    >
      <PixelFrame
        variant={status === 'unknown' ? 'inset' : 'tile'}
        ring={caught ? RARITY_STYLE[species.rarity].ring : 'none'}
        raised={caught}
        contentClassName="items-center gap-0.5 px-1 pb-2 pt-3"
      >
        <CreatureAvatar speciesId={species.id} size={64} silhouette={!caught} />
        <Text
          variant="label"
          numberOfLines={1}
          className={caught ? 'text-paper text-sm' : 'text-night-400 text-sm'}
        >
          {status === 'unknown' ? '???' : species.name}
        </Text>
        <Text variant="micro">{number}</Text>
        {caught ? (
          <View className="absolute right-1 top-1">
            <GameIcon name="paw" size={12} />
          </View>
        ) : null}
      </PixelFrame>
    </Pressable>
  );
}

function Header({
  counts,
  type,
  onType,
  filter,
  onFilter,
}: {
  counts: { seen: number; caught: number; total: number };
  type: ElementType | null;
  onType: (type: ElementType | null) => void;
  filter: BestiaryFilter;
  onFilter: (filter: BestiaryFilter) => void;
}) {
  const t = useMessages(creatureMessages);
  const elements = gameVocabulary().elements;
  return (
    <View className="gap-4 pb-4">
      <PixelFrame variant="panel" raised contentClassName="gap-2 p-3">
        <View className="flex-row items-baseline justify-between">
          <Text variant="label" className="text-paper">
            {t.seen(counts.seen, counts.total)}
          </Text>
          <Text variant="label" className="text-gold-light">
            {t.caughtCount(counts.caught, counts.total)}
          </Text>
        </View>
        <ProgressBar
          tone="reward"
          value={counts.caught / counts.total}
          label={t.completion(Math.round((counts.caught / counts.total) * 100))}
        />
        <Text variant="muted">{t.bestiaryHint}</Text>
      </PixelFrame>

      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t.species}
        className="flex-row flex-wrap gap-2"
      >
        {BESTIARY_FILTERS.map((item) => (
          <FilterChip
            key={item}
            label={t.bestiaryFilters[item]}
            selected={filter === item}
            onPress={() => onFilter(item)}
          />
        ))}
      </View>
      {/* Types : une rangée qui défile plutôt que 2 à 3 lignes de pastilles avant la grille. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View accessibilityRole="radiogroup" accessibilityLabel={t.type} className="flex-row gap-2">
          <FilterChip label={t.allTypes} selected={type === null} onPress={() => onType(null)}>
            <Text variant="small" className="text-paper">
              {t.allShort}
            </Text>
          </FilterChip>
          {ELEMENT_TYPES.map((item) => (
            <FilterChip
              key={item}
              label={elements[item]}
              selected={type === item}
              onPress={() => onType(type === item ? null : item)}
            >
              <GameIcon name={ELEMENT_STYLE[item].icon} size={24} />
            </FilterChip>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

/**
 * Bestiaire (ADR 0030) : tout le catalogue, numéroté, avec ce que le joueur en
 * connaît. Le catalogue est embarqué ; seul l'état vu/capturé vient de l'API.
 */
export function BestiaryGrid() {
  const colors = useColors();
  const { data, error, isPending, refetch, isRefetching } = useBestiary();
  const [type, setType] = useState<ElementType | null>(null);
  const [filter, setFilter] = useState<BestiaryFilter>('all');
  const t = useMessages(creatureMessages);

  if (!data) {
    return (
      <View className="p-4">
        <QueryState
          isPending={isPending}
          error={error}
          onRetry={() => void refetch()}
          loadingLabel={t.loadingBestiary}
        />
      </View>
    );
  }

  const shown = bestiaryEntries(data, { type, filter });
  const padding = (COLUMNS - (shown.length % COLUMNS)) % COLUMNS;

  return (
    <FlatList
      className="bg-background"
      contentContainerClassName="w-full max-w-2xl self-center px-4 pb-8 pt-2"
      columnWrapperClassName="gap-3 pb-4"
      numColumns={COLUMNS}
      data={[...shown, ...Array.from({ length: padding }, () => null)]}
      keyExtractor={(item, index) => item?.species.id ?? `pad-${index}`}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          tintColor={colors.primary}
        />
      }
      ListHeaderComponent={
        <Header
          counts={bestiaryCounts(data)}
          type={type}
          onType={setType}
          filter={filter}
          onFilter={setFilter}
        />
      }
      ListEmptyComponent={
        <PixelFrame variant="inset" contentClassName="items-center gap-2 p-6">
          <GameIcon name="paw" size={48} />
          <Text className="text-muted-foreground text-center">
            {filter === 'caught' ? t.noneCaught : t.allCaught}
          </Text>
        </PixelFrame>
      }
      renderItem={({ item }) =>
        item ? <BestiaryTile entry={item} /> : <View className="flex-1" />
      }
    />
  );
}
