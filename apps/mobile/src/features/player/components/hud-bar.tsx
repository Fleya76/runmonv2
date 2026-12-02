import { ELEMENT_TYPES } from '@runmon/game-core';
import { useRouter } from 'expo-router';
import { Alert, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCurrentUser } from '@/features/auth';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ResourceChip } from '@/shared/components/resource-chip';
import { Text } from '@/shared/components/ui/text';
import { formatNumber } from '@/shared/lib/format';
import { usePlayer } from '../player-queries';

/** Ce que le joueur ne peut pas deviner d'un nombre à côté d'une icône. */
const RESOURCE_HELP = {
  foulees: {
    title: 'Foulées',
    message:
      'La monnaie du jeu. Courses, duels et quêtes en rapportent. Elles servent à acheter les Essences qui manquent pour faire évoluer une créature.',
  },
  essences: {
    title: 'Essences',
    message:
      'Chaque km couru avec une créature active rapporte une Essence de son type. Elles remplacent la condition de course d’une évolution, jamais le niveau.',
  },
} as const;

function explain(resource: keyof typeof RESOURCE_HELP) {
  Alert.alert(RESOURCE_HELP[resource].title, RESOURCE_HELP[resource].message);
}

/**
 * HUD des onglets (docs/design/direction-artistique.md § 3) : avatar du joueur
 * (ouvre le Profil), Foulées et Essences, toujours au même endroit. Gère la zone
 * sûre du haut de l'écran.
 */
export function HudBar({ title }: { title?: string }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const user = useCurrentUser();
  const { data: player } = usePlayer();
  const essences = player
    ? ELEMENT_TYPES.reduce((total, type) => total + (player.essences[type] ?? 0), 0)
    : 0;

  return (
    <View className="bg-background gap-2 px-4 pb-2" style={{ paddingTop: insets.top + 8 }}>
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Profil de ${user.displayName}`}
          onPress={() => router.push('/profile')}
          className="active:opacity-80"
        >
          <PixelFrame
            variant="tile"
            ring="ember"
            contentClassName="bg-ember-dark h-10 w-10 items-center justify-center"
          >
            <Text className="font-pixel-bold text-paper text-xl">
              {user.displayName.charAt(0).toUpperCase()}
            </Text>
          </PixelFrame>
        </Pressable>
        {player ? (
          <View className="flex-1 flex-row flex-wrap gap-2">
            <ResourceChip
              icon="coin"
              value={formatNumber(player.foulees)}
              label={`${formatNumber(player.foulees)} Foulées`}
              onPress={() => explain('foulees')}
            />
            <ResourceChip
              icon="crystal"
              value={formatNumber(essences)}
              label={`${formatNumber(essences)} Essences`}
              onPress={() => explain('essences')}
            />
          </View>
        ) : (
          <View className="flex-1" />
        )}
      </View>
      {title ? (
        <Text variant="h1" role="heading">
          {title}
        </Text>
      ) : null}
    </View>
  );
}
