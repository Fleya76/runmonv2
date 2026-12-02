import type { Creature } from '@runmon/contracts';
import { ELEMENT_LABELS, type ElementType, RULES } from '@runmon/game-core';
import { useState } from 'react';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { QueryState } from '@/shared/components/query-state';
import { Text } from '@/shared/components/ui/text';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { useColors } from '@/shared/lib/theme';
import {
  COLLECTION_SORTS,
  type CollectionSort,
  filterByType,
  SORT_LABELS,
  showTypeFilters,
  sortCreatures,
  typesIn,
} from '../collection';
import { useCreatures } from '../creatures-queries';
import { CreatureCard, CreatureTile, TeamSlot } from './creature-card';
import { FilterChip } from './filter-chip';

const COLUMNS = 3;

function Header({
  team,
  reserveCount,
  types,
  type,
  onType,
  sort,
  onSort,
}: {
  team: Creature[];
  reserveCount: number;
  types: ElementType[];
  type: ElementType | null;
  onType: (type: ElementType | null) => void;
  sort: CollectionSort;
  onSort: (sort: CollectionSort) => void;
}) {
  const slots = Array.from({ length: RULES.team.max }, (_, index) => team[index]);
  return (
    <View className="gap-4 pb-4">
      <View className="gap-2">
        <View className="flex-row items-baseline justify-between">
          <Text variant="h4" role="heading">
            Équipe
          </Text>
          <Text variant="micro">{`${team.length} / ${RULES.team.max}`}</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-3 pb-1 pt-3">
            {slots.map((creature, index) => (
              <TeamSlot key={creature?.id ?? `empty-${index}`} creature={creature} />
            ))}
          </View>
        </ScrollView>
        <Text variant="muted">
          {`La créature couronnée reçoit toute l’XP de vos sorties ; le reste de l’équipe en partage ${Math.round(RULES.teamShareFactor * 100)} %.`}
        </Text>
      </View>

      <View className="gap-2">
        <View className="flex-row items-baseline justify-between">
          <Text variant="h4" role="heading">
            Réserve
          </Text>
          <Text variant="micro">{`${reserveCount} / ${RULES.reserve.max}`}</Text>
        </View>
        {showTypeFilters(reserveCount, types.length, type) ? (
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="Type"
            className="flex-row flex-wrap gap-2"
          >
            <FilterChip
              label="Tous les types"
              selected={type === null}
              onPress={() => onType(null)}
            >
              <Text variant="small" className="text-paper">
                Tous
              </Text>
            </FilterChip>
            {types.map((item) => (
              <FilterChip
                key={item}
                label={ELEMENT_LABELS[item]}
                selected={type === item}
                onPress={() => onType(type === item ? null : item)}
              >
                <GameIcon name={ELEMENT_STYLE[item].icon} size={24} />
              </FilterChip>
            ))}
          </View>
        ) : null}
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Tri"
          className="flex-row flex-wrap items-center gap-2"
        >
          <Text variant="micro" aria-hidden>
            Trier
          </Text>
          {COLLECTION_SORTS.map((item) => (
            <FilterChip
              key={item}
              label={`Trier par ${SORT_LABELS[item].toLowerCase()}`}
              selected={sort === item}
              onPress={() => onSort(item)}
            >
              <Text variant="small" className="text-paper">
                {SORT_LABELS[item]}
              </Text>
            </FilterChip>
          ))}
        </View>
      </View>
    </View>
  );
}

/**
 * Collection (docs/design/direction-artistique.md § 4.2) : l'équipe en emplacements,
 * puis la réserve en grille de tuiles, filtrable par type et triable. Virtualisée.
 */
export function CreatureList() {
  const colors = useColors();
  const { data, error, isPending, refetch, isRefetching } = useCreatures();
  const [type, setType] = useState<ElementType | null>(null);
  const [sort, setSort] = useState<CollectionSort>('level');

  if (!data) {
    return (
      <View className="p-4">
        <QueryState
          isPending={isPending}
          error={error}
          onRetry={() => void refetch()}
          loadingLabel="Chargement des créatures"
        />
      </View>
    );
  }

  // L'équipe garde l'ordre du serveur, créature active en tête.
  const team = data
    .filter((creature) => creature.location === 'team')
    .sort((a, b) => Number(b.isActive) - Number(a.isActive));
  const reserve = data.filter((creature) => creature.location === 'reserve');
  const shown = sortCreatures(filterByType(reserve, type), sort);
  // Lignes complètes : la dernière est complétée de cases vides pour garder la grille.
  const padding = (COLUMNS - (shown.length % COLUMNS)) % COLUMNS;

  return (
    <FlatList
      className="bg-background"
      contentContainerClassName="w-full max-w-2xl self-center px-4 pb-8 pt-2"
      columnWrapperClassName="gap-3 pb-4"
      numColumns={COLUMNS}
      data={[...shown, ...Array.from({ length: padding }, () => null)]}
      keyExtractor={(item, index) => item?.id ?? `pad-${index}`}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          tintColor={colors.primary}
        />
      }
      ListHeaderComponent={
        <Header
          team={team}
          reserveCount={reserve.length}
          types={typesIn(reserve)}
          type={type}
          onType={setType}
          sort={sort}
          onSort={setSort}
        />
      }
      ListEmptyComponent={
        <PixelFrame variant="inset" contentClassName="items-center gap-2 p-6">
          <GameIcon name="paw" size={48} />
          <Text className="text-muted-foreground text-center">
            {reserve.length === 0
              ? 'La réserve est vide. Les créatures rencontrées en fin de sortie peuvent y être gardées.'
              : 'Aucune créature de ce type en réserve.'}
          </Text>
        </PixelFrame>
      }
      renderItem={({ item }) =>
        item ? <CreatureTile creature={item} /> : <View className="flex-1" />
      }
    />
  );
}

/** Créature active, en ligne (résultats de sortie). */
export function ActiveCreature() {
  const { data, error, isPending, refetch } = useCreatures();
  const active = data?.find((creature) => creature.isActive);
  if (!data) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel="Chargement de la créature active"
      />
    );
  }
  return active ? (
    <CreatureCard creature={active} />
  ) : (
    <Text className="text-muted-foreground">Aucune créature active.</Text>
  );
}
