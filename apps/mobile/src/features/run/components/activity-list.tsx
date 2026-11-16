import { Link } from 'expo-router';
import { Footprints } from 'lucide-react-native';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { QueryState } from '@/shared/components/query-state';
import { Text } from '@/shared/components/ui/text';
import { formatDateTime, formatDistance, formatNumber } from '@/shared/lib/format';
import { StravaCard } from '@/features/strava';
import { useColors } from '@/shared/lib/theme';
import { useActivityList } from '../run-queries';
import { GpxImport } from './gpx-import';

const STATUS_LABELS = { accepted: null, rejected: 'Refusée', duplicate: 'Doublon' } as const;

export function ActivityList() {
  const colors = useColors();
  const {
    data,
    error,
    isPending,
    refetch,
    isRefetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useActivityList();

  return (
    <FlatList
      className="bg-background"
      contentContainerClassName="gap-3 p-6"
      data={data ?? []}
      keyExtractor={(activity) => activity.id}
      refreshing={isRefetching && !isFetchingNextPage}
      onRefresh={() => void refetch()}
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
      }}
      ListHeaderComponent={
        <View className="gap-3">
          <StravaCard />
          <GpxImport />
        </View>
      }
      ListEmptyComponent={
        isPending || error ? (
          <QueryState
            isPending={isPending}
            error={error}
            onRetry={() => void refetch()}
            loadingLabel="Chargement des sorties"
          />
        ) : (
          <View className="border-border items-center gap-2 rounded-xl border border-dashed p-8">
            <Footprints size={32} color={colors.mutedForeground} aria-hidden />
            <Text className="text-muted-foreground text-center">
              Aucune sortie pour le moment. Lancez-vous depuis l’accueil !
            </Text>
          </View>
        )
      }
      ListFooterComponent={
        isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined
      }
      renderItem={({ item }) => {
        const status = STATUS_LABELS[item.status];
        return (
          <Link
            href={{ pathname: '/activity/[activityId]', params: { activityId: item.id } }}
            asChild
          >
            <Pressable
              accessibilityRole="link"
              className="bg-card border-border active:bg-accent min-h-11 flex-row items-center justify-between gap-3 rounded-lg border p-4"
            >
              <View className="flex-1 gap-1">
                <Text className="font-bold">
                  {`${item.kind === 'walk' ? 'Marche' : 'Course'} · ${formatDistance(item.distanceM)}`}
                </Text>
                <Text variant="muted">{formatDateTime(item.startedAt)}</Text>
              </View>
              <Text className={status ? 'text-destructive' : 'text-muted-foreground'}>
                {status ?? `+${formatNumber(item.creditedXp)} XP`}
              </Text>
            </Pressable>
          </Link>
        );
      }}
    />
  );
}
