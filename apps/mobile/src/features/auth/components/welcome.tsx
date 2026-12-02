import { STARTER_IDS, type StarterId } from '@runmon/game-core';
import { Link } from 'expo-router';
import { ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CampBackdrop } from '@/shared/components/camp-backdrop';
import { CreatureAvatar } from '@/shared/components/creature-avatar';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useStepBob } from '@/shared/lib/use-step-bob';

/** Un starter qui piétine sur place ; rythmes décalés pour que le trio ne bouge pas d'un bloc. */
function Idle({ id, size, intervalMs }: { id: StarterId; size: 64 | 128; intervalMs: number }) {
  const bob = useStepBob(size === 128 ? 4 : 2, intervalMs);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: bob.get() }] }));
  return (
    <Animated.View style={motion}>
      <CreatureAvatar speciesId={id} size={size} />
    </Animated.View>
  );
}

/**
 * Premier écran d'une installation neuve : le Camp et les trois starters (le
 * lieu où le joueur va vivre), ce qu'est RunMon, puis l'inscription (action
 * principale, sous le pouce) ou la connexion.
 */
export function Welcome() {
  const [left, center, right] = STARTER_IDS;
  return (
    <SafeAreaView className="bg-background flex-1">
      {/* Défile seulement si le texte agrandi ou un petit écran ne laisse pas tout tenir. */}
      <ScrollView contentContainerClassName="w-full max-w-2xl self-center grow justify-between gap-6 p-4 pb-6">
        <View className="flex-1 justify-center gap-6">
          <PixelFrame variant="tile" raised contentClassName="overflow-hidden">
            <CampBackdrop phase="dusk" className="h-80">
              <View className="absolute bottom-3 left-4 flex-row items-end gap-1">
                <Idle id={left} size={64} intervalMs={430} />
                <Idle id={center} size={128} intervalMs={500} />
                <Idle id={right} size={64} intervalMs={570} />
              </View>
            </CampBackdrop>
          </PixelFrame>
          <View className="gap-3">
            <Text variant="display" role="heading" className="text-4xl">
              RunMon
            </Text>
            <Text className="text-paper text-xl">Vos sorties font grandir des créatures.</Text>
            <Text className="text-muted-foreground">
              Courez ou marchez : chaque mètre fait progresser votre compagnon, et des créatures
              sauvages vous suivent en chemin.
            </Text>
          </View>
        </View>
        <View className="gap-3">
          <Link href="/sign-up" asChild>
            <Button size="lg">
              <Text>Commencer</Text>
            </Button>
          </Link>
          <Link href="/sign-in" asChild>
            <Button size="lg" variant="secondary">
              <Text>J’ai déjà un compte</Text>
            </Button>
          </Link>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
