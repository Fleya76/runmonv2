import { ApiError } from '@runmon/api-client';
import type { Drop } from '@runmon/contracts';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { CreatureAvatar, speciesInfo } from '@/features/creatures';
import { Banner } from '@/shared/components/banner';
import { Pill } from '@/shared/components/pill';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { TypeBadge } from '@/shared/components/type-badge';
import { RARITY_STYLE } from '@/shared/lib/rarity-style';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { commonMessages } from '@/shared/i18n/common';
import { pick, useMessages } from '@/shared/i18n/messages';
import { animalName } from '@/shared/i18n/species-texts';
import { describeApiError } from '@/shared/lib/form-errors';
import { useClaimDrop, useStartBattle } from '../drops-queries';
import { dropMessages } from '../i18n';

function errorMessage(error: unknown): string | null {
  if (!error) return null;
  const errors: Partial<Record<string, string>> = pick(dropMessages).errors;
  if (error instanceof ApiError) return errors[error.code] ?? describeApiError(error);
  return describeApiError(error);
}

const REVEAL_DELAY_MS = 700;
/** Rencontres déjà révélées : la silhouette ne se rejoue pas à chaque retour sur l'écran. */
const revealedDrops = new Set<string>();

/** Silhouette puis révélation, une seule fois, sauf si l'animation est réduite. */
function useEncounterReveal(dropId: string, enabled: boolean): boolean {
  const reducedMotion = useReducedMotion();
  const [hidden, setHidden] = useState(
    () => enabled && !reducedMotion && !revealedDrops.has(dropId),
  );
  useEffect(() => {
    if (!hidden) return;
    const timer = setTimeout(() => {
      revealedDrops.add(dropId);
      setHidden(false);
    }, REVEAL_DELAY_MS);
    return () => clearTimeout(timer);
  }, [dropId, hidden]);
  return hidden;
}

/**
 * Rencontre de fin de sortie : à affronter (la capture se joue en combat),
 * puis, une fois capturée, à placer en équipe ou en réserve.
 */
export function DropCard({
  drop,
  reveal = false,
  reason = null,
}: {
  drop: Drop;
  /** Révélation de la créature (écran de résultat). */
  reveal?: boolean;
  /** Ce qui l'a fait apparaître pendant cette sortie. */
  reason?: string | null;
}) {
  const router = useRouter();
  const claim = useClaimDrop(drop.id);
  const start = useStartBattle(drop.id);
  const { name, typeLabel, rarityLabel, species } = speciesInfo(drop.speciesId);
  const hidden = useEncounterReveal(drop.id, reveal && drop.status === 'pending');
  const t = useMessages(dropMessages);
  const common = useMessages(commonMessages);

  if (drop.status === 'kept' || drop.status === 'released' || drop.status === 'fled') {
    return <Text className="text-muted-foreground">{t.closed[drop.status](name)}</Text>;
  }

  const captured = drop.status === 'captured';
  const busy = claim.isPending || start.isPending;
  const message = errorMessage(claim.error) ?? errorMessage(start.error);

  const fight = () =>
    start.mutate(undefined, {
      onSuccess: (battle) =>
        router.push({ pathname: '/battle/[battleId]', params: { battleId: battle.id } }),
    });

  const confirmRelease = () =>
    Alert.alert(t.releaseTitle(name), t.releaseBody, [
      { text: common.cancel, style: 'cancel' },
      { text: t.release, style: 'destructive', onPress: () => claim.mutate('release') },
    ]);

  return (
    <PixelFrame
      variant="panel"
      ring={species ? RARITY_STYLE[species.rarity].ring : 'gold'}
      raised
      // Pendant la silhouette, le lecteur d'écran ne dévoile pas la créature avant l'image.
      accessibilityLabel={
        hidden ? t.hiddenLabel : t.label([name, typeLabel, rarityLabel].filter(Boolean).join(', '))
      }
      contentClassName="gap-4 p-4"
    >
      {/* Une phrase, pas une micro-étiquette (DA § 2.3 : micro = deux mots au plus). */}
      <Text variant="label" className="text-gold">
        {captured ? t.captured : t.followed}
      </Text>
      <View className="flex-row items-center gap-3">
        {hidden ? (
          <CreatureAvatar speciesId={drop.speciesId} size={128} silhouette />
        ) : (
          <Animated.View entering={reveal ? FadeIn.duration(250) : undefined}>
            <CreatureAvatar speciesId={drop.speciesId} size={128} />
          </Animated.View>
        )}
        <View className="flex-1 gap-2">
          <Text
            variant="h3"
            accessibilityLabel={hidden ? t.unknown : undefined}
            // La révélation est annoncée : le nom remplace « ??? ».
            accessibilityLiveRegion={reveal ? 'polite' : undefined}
          >
            {hidden ? '???' : name}
          </Text>
          {/* Invisible pendant la silhouette, et muet : le type ne se lit pas avant l'image. */}
          <View
            className={hidden ? 'flex-row flex-wrap gap-2 opacity-0' : 'flex-row flex-wrap gap-2'}
            importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
            accessibilityElementsHidden={hidden}
          >
            {species ? <TypeBadge type={species.type} /> : null}
            {species && rarityLabel ? (
              <Pill label={rarityLabel} tone={RARITY_STYLE[species.rarity].tone} />
            ) : null}
          </View>
          {species && !hidden ? <Text variant="muted">{animalName(species.animal)}</Text> : null}
        </View>
      </View>
      {reason && !hidden ? (
        <Text variant="small" className="text-leaf">
          {reason}
        </Text>
      ) : null}
      {message ? <Banner tone="error" message={message} /> : null}
      <View className="gap-2">
        {captured ? (
          <>
            <Button
              pending={claim.isPending && claim.variables === 'team'}
              disabled={busy}
              onPress={() => claim.mutate('team')}
            >
              <Text>{t.addToTeam}</Text>
            </Button>
            <Button
              variant="secondary"
              pending={claim.isPending && claim.variables === 'reserve'}
              disabled={busy}
              onPress={() => claim.mutate('reserve')}
            >
              <Text>{t.keepInReserve}</Text>
            </Button>
          </>
        ) : (
          <>
            <Text variant="muted">{t.captureHint}</Text>
            <Button size="lg" pending={start.isPending} disabled={busy} onPress={fight}>
              <Text>{drop.battleId ? t.resume : t.fight}</Text>
            </Button>
          </>
        )}
        <Button variant="ghost" disabled={busy} onPress={confirmRelease}>
          <Text>{t.release}</Text>
        </Button>
      </View>
    </PixelFrame>
  );
}
