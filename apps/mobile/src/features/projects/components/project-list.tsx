import type { ReactElement } from 'react';
import { Link, useRouter } from 'expo-router';
import { FolderOpen, Plus } from 'lucide-react-native';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useColors } from '@/shared/lib/theme';
import { useProjectList } from '../projects-queries';

export function ProjectList({ header }: { header: ReactElement }) {
  const colors = useColors();
  const router = useRouter();
  const {
    data,
    error,
    isPending,
    isError,
    refetch,
    isRefetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useProjectList();

  return (
    <FlatList
      className="bg-background"
      contentContainerClassName="gap-3 p-6"
      data={data ?? []}
      keyExtractor={(project) => project.id}
      refreshing={isRefetching && !isFetchingNextPage}
      onRefresh={() => void refetch()}
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
      }}
      ListHeaderComponent={
        <View className="mb-3 gap-4">
          {header}
          <Button onPress={() => router.push('/projects/new')}>
            <Plus size={18} color={colors.primaryForeground} aria-hidden />
            <Text>Nouveau projet</Text>
          </Button>
        </View>
      }
      ListEmptyComponent={
        isPending ? (
          <ActivityIndicator accessibilityLabel="Chargement des projets" color={colors.primary} />
        ) : isError ? (
          <View className="gap-4">
            <Banner tone="error" message={describeApiError(error)} />
            <Button variant="outline" onPress={() => void refetch()}>
              <Text>Réessayer</Text>
            </Button>
          </View>
        ) : (
          <View className="border-border items-center gap-2 rounded-xl border border-dashed p-8">
            <FolderOpen size={32} color={colors.mutedForeground} aria-hidden />
            <Text className="text-muted-foreground text-center">Aucun projet pour le moment.</Text>
          </View>
        )
      }
      ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : null}
      renderItem={({ item }) => (
        <Link href={{ pathname: '/projects/[projectId]', params: { projectId: item.id } }} asChild>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={item.status === 'archived' ? `${item.name}, archivé` : item.name}
            className="bg-card border-border active:bg-accent min-h-11 gap-1 rounded-lg border p-4"
          >
            <Text className="text-lg font-bold">{item.name}</Text>
            {item.status === 'archived' && (
              <Text className="text-muted-foreground text-sm">Archivé</Text>
            )}
            {item.description ? (
              <Text numberOfLines={2} className="text-muted-foreground">
                {item.description}
              </Text>
            ) : null}
          </Pressable>
        </Link>
      )}
    />
  );
}
