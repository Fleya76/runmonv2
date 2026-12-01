import type { Battle } from '@runmon/contracts';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { coachTip } from '../battle-coach';
import { useBattle } from '../battle-queries';
import { journalTurns } from '../battle-text';
import { useBattleCoach } from '../use-battle-coach';

const TIPS = [
  'Le Souffle paie les capacités fortes. Il remonte d’un point à chaque tour : l’attaque de base est gratuite.',
  'Les types comptent : une capacité marquée d’une flèche verte fait 30 % de dégâts en plus, une flèche rouge 25 % en moins.',
  'Chaque créature a un rôle. Un Frappeur tape plus fort quand il est en forme ; un Rempart encaisse mieux quand il est blessé.',
  'Changer de créature prend le tour. Un Éclaireur frappe plus fort à son entrée, un Gardien encaisse mieux à la sienne.',
  '« Auto » laisse l’IA finir le combat à votre place, sans tenter de capture.',
  'Pendant l’animation d’un tour, touchez la boîte de dialogue pour la passer.',
] as const;

/**
 * Bulle du coach (DA § 4.3) : le conseil du tour, posé au-dessus des commandes,
 * la pointe vers elles. Fermable ; l'écran « Aide et journal » le réaffiche.
 */
export function CoachBubble({ battle }: { battle: Battle }) {
  const { enabled, setEnabled } = useBattleCoach();
  const reduceMotion = useReducedMotion();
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
          accessibilityLabel="Masquer les conseils"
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Aide et journal du combat"
      onPress={() => router.push({ pathname: '/battle-guide/[battleId]', params: { battleId } })}
      className="h-11 w-11 items-center justify-center active:opacity-60"
    >
      <GameIcon name="scroll" size={24} />
    </Pressable>
  );
}

function turnTitle(turn: number): string {
  return turn === 0 ? 'Entrée en jeu' : `Tour ${turn}`;
}

/**
 * Aide-mémoire et journal complet du combat, sur un écran à part : l'écran de
 * combat reste fixe, et le journal se lit à son rythme (lecteurs d'écran compris).
 */
export function BattleGuide({ battleId }: { battleId: string }) {
  const { data, error, isPending, refetch } = useBattle(battleId);
  const coach = useBattleCoach();
  const turns = data ? journalTurns(data) : [];
  return (
    <View className="gap-6">
      <View className="gap-3">
        <Text variant="h3">Comment se joue un combat ?</Text>
        <PixelFrame variant="inset" contentClassName="gap-2 p-3">
          {TIPS.map((tip) => (
            <Text key={tip} className="text-sm">{`• ${tip}`}</Text>
          ))}
        </PixelFrame>
        <Button variant="secondary" onPress={() => coach.setEnabled(!coach.enabled)}>
          <Text>
            {coach.enabled ? 'Masquer les conseils du tour' : 'Afficher les conseils du tour'}
          </Text>
        </Button>
      </View>

      <View className="gap-3">
        <Text variant="h3">Journal du combat</Text>
        {data ? (
          turns.length > 0 ? (
            turns.map(({ turn, lines }) => (
              <PixelFrame key={turn} variant="panel" contentClassName="gap-1 p-3">
                <Text variant="micro">{turnTitle(turn)}</Text>
                {lines.map((line, index) => (
                  <Text key={`${index}-${line}`} className="text-sm">
                    {line}
                  </Text>
                ))}
              </PixelFrame>
            ))
          ) : (
            <Text variant="muted">Aucun coup joué pour l’instant.</Text>
          )
        ) : (
          <QueryState
            isPending={isPending}
            error={error}
            onRetry={() => void refetch()}
            loadingLabel="Chargement du journal"
          />
        )}
      </View>
    </View>
  );
}
