import { Link } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { QueryState } from '@/shared/components/query-state';
import { Text } from '@/shared/components/ui/text';
import { formatDateTime, formatDistance, formatNumber } from '@/shared/lib/format';
import { StravaCard } from '@/features/strava';
import { useColors } from '@/shared/lib/theme';
import { useActivityList } from '../run-queries';
import { GpxImport } from './gpx-import';
import { HealthImport } from './health-import';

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
      contentContainerClassName="gap-3 p-4"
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
          <HealthImport />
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
          <PixelFrame variant="inset" contentClassName="items-center gap-3 p-8">
            <GameIcon name="shoe" size={48} />
            <Text className="text-muted-foreground text-center">
              Aucune sortie pour le moment. Touchez Courir pour partir !
            </Text>
          </PixelFrame>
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
            <Pressable accessibilityRole="link" className="active:opacity-80">
              <PixelFrame
                variant="panel"
                contentClassName="min-h-11 flex-row items-center justify-between gap-3 p-4"
              >
                <View className="flex-1 gap-1">
                  <Text variant="label">
                    {`${item.kind === 'walk' ? 'Marche' : 'Course'} · ${formatDistance(item.distanceM)}`}
                  </Text>
                  <Text variant="muted">{formatDateTime(item.startedAt)}</Text>
                </View>
                <Text className={status ? 'text-destructive' : 'text-muted-foreground'}>
                  {status ?? `+${formatNumber(item.creditedXp)} XP`}
                </Text>
              </PixelFrame>
            </Pressable>
          </Link>
        );
      }}
    />
  );
}
