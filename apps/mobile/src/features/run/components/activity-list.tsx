import { Link, useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { formatDateTime, formatDistance, formatNumber } from '@/shared/lib/format';
import { StravaCard } from '@/features/strava';
import { useColors } from '@/shared/lib/theme';
import { useActivityList } from '../run-queries';
import { GpxImport } from './gpx-import';
import { HealthImport } from './health-import';

const STATUS_LABELS = { accepted: null, rejected: 'Refusée', duplicate: 'Doublon' } as const;

export function ActivityList() {
  const router = useRouter();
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
      contentContainerClassName="w-full max-w-2xl self-center gap-3 p-4"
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
          <PixelFrame variant="inset" contentClassName="items-center gap-4 p-6">
            <GameIcon name="shoe" size={48} />
            <Text className="text-muted-foreground text-center">
              Aucune sortie pour le moment. Votre première course fera grandir votre compagnon.
            </Text>
            <Button size="lg" className="self-stretch" onPress={() => router.push('/run')}>
              <Text>Courir</Text>
            </Button>
          </PixelFrame>
        )
      }
      ListFooterComponent={
        isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined
      }
      renderItem={({ item }) => {
        const status = STATUS_LABELS[item.status];
        const title = `${item.kind === 'walk' ? 'Marche' : 'Course'} · ${formatDistance(item.distanceM)}`;
        const outcome = status ?? `+${formatNumber(item.creditedXp)} XP`;
        return (
          <Link
            href={{ pathname: '/activity/[activityId]', params: { activityId: item.id } }}
            asChild
          >
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`${title}, ${formatDateTime(item.startedAt)}, ${outcome}`}
              className="active:opacity-80"
            >
              <PixelFrame
                variant="panel"
                contentClassName="min-h-11 flex-row items-center justify-between gap-3 p-4"
              >
                <View className="flex-1 gap-1">
                  <Text variant="label">{title}</Text>
                  <Text variant="muted">{formatDateTime(item.startedAt)}</Text>
                </View>
                {/* XP en bleu ciel (DA § 2.7) ; une sortie non comptée est écrite, pas seulement colorée. */}
                <Text variant="small" className={status ? 'text-ruby-light' : 'text-sky-light'}>
                  {outcome}
                </Text>
              </PixelFrame>
            </Pressable>
          </Link>
        );
      }}
    />
  );
}
