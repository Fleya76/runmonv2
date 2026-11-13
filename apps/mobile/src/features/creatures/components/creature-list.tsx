import type { Creature } from '@runmon/contracts';
import { RULES } from '@runmon/game-core';
import { RefreshControl, ScrollView, View } from 'react-native';
import { QueryState } from '@/shared/components/query-state';
import { Text } from '@/shared/components/ui/text';
import { useColors } from '@/shared/lib/theme';
import { useCreatures } from '../creatures-queries';
import { CreatureCard } from './creature-card';

function Section({
  title,
  creatures,
  empty,
}: {
  title: string;
  creatures: Creature[];
  empty: string;
}) {
  return (
    <View className="gap-3">
      <Text variant="large" role="heading">
        {title}
      </Text>
      {creatures.length === 0 ? (
        <Text className="text-muted-foreground">{empty}</Text>
      ) : (
        creatures.map((creature) => <CreatureCard key={creature.id} creature={creature} />)
      )}
    </View>
  );
}

export function CreatureList() {
  const colors = useColors();
  const { data, error, isPending, refetch, isRefetching } = useCreatures();
  const team = data?.filter((c) => c.location === 'team') ?? [];
  const reserve = data?.filter((c) => c.location === 'reserve') ?? [];

  return (
    <ScrollView
      className="bg-background"
      contentContainerClassName="gap-6 p-6"
      refreshControl={
        <RefreshControl
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          tintColor={colors.primary}
        />
      }
    >
      {data ? (
        <>
          <Section
            title={`Équipe (${team.length}/${RULES.team.max})`}
            creatures={team}
            empty="Aucune créature dans l’équipe."
          />
          <Section
            title={`Réserve (${reserve.length}/${RULES.reserve.max})`}
            creatures={reserve}
            empty="La réserve est vide. Les créatures rencontrées peuvent y être gardées."
          />
        </>
      ) : (
        <QueryState
          isPending={isPending}
          error={error}
          onRetry={() => void refetch()}
          loadingLabel="Chargement des créatures"
        />
      )}
    </ScrollView>
  );
}

/** Créature active, pour l'accueil. */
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
