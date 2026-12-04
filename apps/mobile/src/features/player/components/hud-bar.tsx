import { ELEMENT_TYPES } from '@runmon/game-core';
import { useRouter } from 'expo-router';
import { Alert, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCurrentUser } from '@/features/auth';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ResourceChip } from '@/shared/components/resource-chip';
import { Text } from '@/shared/components/ui/text';
import { pick, useMessages } from '@/shared/i18n/messages';
import { formatNumber } from '@/shared/lib/format';
import { playerMessages } from '../i18n';
import { usePlayer } from '../player-queries';

/** Ce que le joueur ne peut pas deviner d'un nombre à côté d'une icône. */
function explain(resource: 'foulees' | 'essences') {
  const t = pick(playerMessages).hud;
  if (resource === 'foulees') Alert.alert(t.fouleesTitle, t.fouleesHelp);
  else Alert.alert(t.essencesTitle, t.essencesHelp);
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
  const t = useMessages(playerMessages).hud;
  const essences = player
    ? ELEMENT_TYPES.reduce((total, type) => total + (player.essences[type] ?? 0), 0)
    : 0;

  return (
    <View className="bg-background gap-2 px-4 pb-2" style={{ paddingTop: insets.top + 8 }}>
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.profile(user.displayName)}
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
              label={t.foulees(formatNumber(player.foulees))}
              onPress={() => explain('foulees')}
            />
            <ResourceChip
              icon="crystal"
              value={formatNumber(essences)}
              label={t.essences(formatNumber(essences))}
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
