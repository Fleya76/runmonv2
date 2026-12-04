import type { Battle } from '@runmon/contracts';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { coachTip } from '../battle-coach';
import { useBattle } from '../battle-queries';
import { journalTurns } from '../battle-text';
import { battleMessages } from '../i18n';
import { useBattleCoach } from '../use-battle-coach';

/**
 * Bulle du coach (DA § 4.3) : le conseil du tour, posé au-dessus des commandes,
 * la pointe vers elles. Fermable ; l'écran « Aide et journal » le réaffiche.
 */
export function CoachBubble({ battle }: { battle: Battle }) {
  const { enabled, setEnabled } = useBattleCoach();
  const reduceMotion = useReducedMotion();
  const t = useMessages(battleMessages).help;
  const tip = coachTip(battle);
  if (!enabled || !tip) return null;
  return (
    <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(200)}>
      <PixelFrame
        variant="paper"
        accessibilityLiveRegion="polite"
        contentClassName="flex-row items-center gap-2 py-1 pl-3"
      >
        <GameIcon name="orb" size={24} />
        <Text className="text-ink flex-1 text-sm">{tip}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.hideTips}
          onPress={() => setEnabled(false)}
          className="h-11 w-11 items-center justify-center active:opacity-60"
        >
          <GameIcon name="close" size={24} />
        </Pressable>
      </PixelFrame>
      {/* Pointe en escalier, vers les commandes. */}
      <View importantForAccessibility="no-hide-descendants" className="ml-8">
        <View className="bg-paper-shade h-1.5 w-4" />
        <View className="bg-paper-shade h-1.5 w-2" />
      </View>
    </Animated.View>
  );
}

/** Bouton d'en-tête : ouvre l'aide et le journal du combat. */
export function BattleGuideButton({ battleId }: { battleId: string }) {
  const router = useRouter();
  const t = useMessages(battleMessages).help;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t.guide}
      onPress={() => router.push({ pathname: '/battle-guide/[battleId]', params: { battleId } })}
      className="h-11 w-11 items-center justify-center active:opacity-60"
    >
      <GameIcon name="scroll" size={24} />
    </Pressable>
  );
}

function turnTitle(turn: number, t: { entry: string; turn: (n: number) => string }): string {
  return turn === 0 ? t.entry : t.turn(turn);
}

/**
 * Aide-mémoire et journal complet du combat, sur un écran à part : l'écran de
 * combat reste fixe, et le journal se lit à son rythme (lecteurs d'écran compris).
 */
export function BattleGuide({ battleId }: { battleId: string }) {
  const { data, error, isPending, refetch } = useBattle(battleId);
  const coach = useBattleCoach();
  const turns = data ? journalTurns(data) : [];
  const t = useMessages(battleMessages).help;
  return (
    <View className="gap-6">
      <View className="gap-3">
        <Text variant="h3">{t.howTo}</Text>
        <PixelFrame variant="inset" contentClassName="gap-2 p-3">
          {t.tips.map((tip) => (
            <Text key={tip} className="text-sm">{`• ${tip}`}</Text>
          ))}
        </PixelFrame>
        <Button variant="secondary" onPress={() => coach.setEnabled(!coach.enabled)}>
          <Text>{coach.enabled ? t.hideTurnTips : t.showTurnTips}</Text>
        </Button>
      </View>

      <View className="gap-3">
        <Text variant="h3">{t.journal}</Text>
        {data ? (
          turns.length > 0 ? (
            turns.map(({ turn, lines }) => (
              <PixelFrame key={turn} variant="panel" contentClassName="gap-1 p-3">
                <Text variant="micro">{turnTitle(turn, t)}</Text>
                {lines.map((line, index) => (
                  <Text key={`${index}-${line}`} className="text-sm">
                    {line}
                  </Text>
                ))}
              </PixelFrame>
            ))
          ) : (
            <Text variant="muted">{t.noMoves}</Text>
          )
        ) : (
          <QueryState
            isPending={isPending}
            error={error}
            onRetry={() => void refetch()}
            loadingLabel={t.loadingJournal}
          />
        )}
      </View>
    </View>
  );
}
