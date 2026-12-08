import { findSpecies } from '@runmon/game-core';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Modal, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CreatureAvatar } from '@/shared/components/creature-avatar';
import { TypeBadge } from '@/shared/components/type-badge';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { flashHaptic, rewardHaptic } from '@/shared/lib/haptics';
import { useStepBob } from '@/shared/lib/use-step-bob';
import { cn } from '@/shared/lib/utils';
import { type EvolutionStep, evolutionSteps, revealedStep } from '../evolution-timeline';
import { creatureMessages } from '../i18n';
import { speciesInfo } from '../species-info';

/** Halo en paliers derrière la nouvelle forme (tailles en dp), du plus large au plus serré. */
const GLOW = [
  { size: 288, opacity: 'opacity-10' },
  { size: 240, opacity: 'opacity-20' },
  { size: 200, opacity: 'opacity-30' },
] as const;

/** Étincelles fixes autour de la révélation (en % de la scène). */
const SPARKS = [
  { left: 18, top: 22 },
  { left: 78, top: 18 },
  { left: 12, top: 62 },
  { left: 84, top: 58 },
  { left: 30, top: 84 },
  { left: 68, top: 86 },
] as const;

/**
 * Évolution plein écran (docs/design/direction-artistique.md § 5) : l'ancienne
 * forme alterne avec la silhouette de la nouvelle, de plus en plus vite, un flash,
 * puis la nouvelle forme se révèle. Un toucher passe directement à la révélation ;
 * avec le mouvement réduit, elle est montrée tout de suite, sans flash.
 */
export function EvolutionSequence({
  fromSpeciesId,
  toSpeciesId,
  onClose,
}: {
  fromSpeciesId: string;
  toSpeciesId: string;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const t = useMessages(creatureMessages).detail;
  const from = speciesInfo(fromSpeciesId).name;
  const to = speciesInfo(toSpeciesId).name;
  const type = findSpecies(toSpeciesId)?.type;
  const [steps] = useState(() => evolutionSteps(reduceMotion));
  const [step, setStep] = useState<EvolutionStep>(steps[0]);
  const revealed = step.stage === 'revealed';

  useEffect(() => {
    // Une fois révélée (fin de séquence ou toucher « passer »), on n'y revient plus.
    const timers = steps
      .slice(1)
      .map((next) =>
        setTimeout(
          () => setStep((current) => (current.stage === 'revealed' ? current : next)),
          next.atMs,
        ),
      );
    return () => timers.forEach(clearTimeout);
  }, [steps]);

  useEffect(() => {
    if (step.stage === 'flash' && step.flashFull) flashHaptic();
  }, [step]);

  useEffect(() => {
    if (!revealed) return;
    rewardHaptic();
    AccessibilityInfo.announceForAccessibility(t.born(to));
  }, [revealed, t, to]);

  const skip = () => {
    if (!revealed) setStep(revealedStep(0));
  };

  const bob = useStepBob();
  const idle = useAnimatedStyle(() => ({ transform: [{ translateY: revealed ? bob.get() : 0 }] }));
  const fill = type ? ELEMENT_STYLE[type].fillClass : 'bg-gold';

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable
        accessibilityViewIsModal
        // Révélée : le titre et « Continuer » sont lus séparément, pas comme un seul bouton.
        accessible={!revealed}
        accessibilityRole={revealed ? undefined : 'button'}
        accessibilityLabel={revealed ? undefined : t.evolving(from)}
        accessibilityHint={revealed ? undefined : t.skipHint}
        onPress={skip}
        disabled={revealed}
        className="bg-night-950 flex-1"
        style={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }}
      >
        <View className="items-center gap-2 px-6">
          {/* Pas de région live : la révélation est annoncée une fois, explicitement. */}
          <Text role="heading" className="font-pixel-bold text-paper text-center text-2xl">
            {revealed ? t.born(to) : t.evolving(from)}
          </Text>
          {revealed && type ? <TypeBadge type={type} /> : null}
        </View>

        <View className="flex-1 items-center justify-center">
          {revealed ? (
            <>
              {GLOW.map((ring) => (
                <View
                  key={ring.size}
                  className={cn('absolute', fill, ring.opacity)}
                  style={{ width: ring.size, height: ring.size }}
                />
              ))}
              {SPARKS.map((spark) => (
                <View
                  key={`${spark.left}-${spark.top}`}
                  className={cn('absolute h-3 w-3', fill)}
                  style={{ left: `${spark.left}%`, top: `${spark.top}%` }}
                />
              ))}
            </>
          ) : null}
          <Animated.View style={idle}>
            {step.showNext ? (
              <CreatureAvatar speciesId={toSpeciesId} size={192} silhouette={!revealed} />
            ) : (
              <CreatureAvatar speciesId={fromSpeciesId} size={192} />
            )}
          </Animated.View>
        </View>

        <View className="min-h-14 justify-end px-6">
          {revealed ? (
            <Button variant="reward" size="lg" onPress={onClose}>
              <Text>{t.continue}</Text>
            </Button>
          ) : (
            <Text variant="micro" className="text-center">
              {t.skipHint}
            </Text>
          )}
        </View>

        {step.stage === 'flash' ? (
          <View
            pointerEvents="none"
            className={cn(
              'bg-paper absolute inset-0',
              step.flashFull ? 'opacity-100' : 'opacity-50',
            )}
          />
        ) : null}
      </Pressable>
    </Modal>
  );
}
