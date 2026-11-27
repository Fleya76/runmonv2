import type { Battle } from '@runmon/contracts';
import { useState } from 'react';
import { View } from 'react-native';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { coachTip } from '../battle-coach';
import { useBattleCoach } from '../use-battle-coach';

const TIPS = [
  'Le Souffle paie les capacités fortes. Il remonte d’un point à chaque tour : l’attaque de base est gratuite.',
  'Les types comptent : une attaque efficace fait 30 % de dégâts en plus, une attaque résistée 25 % en moins.',
  'Chaque créature a un rôle. Un Frappeur tape plus fort quand il est en forme ; un Rempart encaisse mieux quand il est blessé.',
  'Changer de créature prend le tour. Un Éclaireur frappe plus fort à son entrée, un Gardien encaisse mieux à la sienne.',
  '« Auto » laisse l’IA finir le combat à votre place.',
] as const;

/** Conseil du tour (tutoriel), affiché au-dessus des actions tant que le joueur le souhaite. */
export function BattleCoach({ battle }: { battle: Battle }) {
  const { enabled, setEnabled } = useBattleCoach();
  const tip = coachTip(battle);
  if (!enabled || !tip) return null;
  return (
    <PixelFrame
      variant="panel"
      ring="gold"
      accessibilityLiveRegion="polite"
      contentClassName="flex-row items-start gap-3 p-3"
    >
      <GameIcon name="orb" size={24} />
      <View className="flex-1 gap-1">
        <Text variant="micro" className="text-gold">
          Conseil
        </Text>
        <Text className="text-sm">{tip}</Text>
        <Button variant="link" className="self-start" onPress={() => setEnabled(false)}>
          <Text>Masquer les conseils</Text>
        </Button>
      </View>
    </PixelFrame>
  );
}

/** Aide-mémoire du combat, replié par défaut pour ne pas gêner les habitués. */
export function BattleHelp() {
  const [open, setOpen] = useState(false);
  const coach = useBattleCoach();
  return (
    <View className="gap-2">
      <Button
        variant="ghost"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
      >
        <Text>{open ? 'Masquer l’aide' : 'Comment se joue un combat ?'}</Text>
      </Button>
      {open ? (
        <PixelFrame variant="inset" contentClassName="gap-2 p-3">
          {TIPS.map((tip) => (
            <Text key={tip} className="text-sm">{`• ${tip}`}</Text>
          ))}
          {coach.enabled ? null : (
            <Button variant="secondary" onPress={() => coach.setEnabled(true)}>
              <Text>Réafficher les conseils du tour</Text>
            </Button>
          )}
        </PixelFrame>
      ) : null}
    </View>
  );
}
