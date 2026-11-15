import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';

const TIPS = [
  'Le Souffle paie les capacités fortes. Il remonte d’un point à chaque tour : l’attaque de base est gratuite.',
  'Les types comptent : une attaque efficace fait 30 % de dégâts en plus, une attaque résistée 25 % en moins.',
  'Chaque créature a un rôle. Un Frappeur tape plus fort quand il est en forme ; un Rempart encaisse mieux quand il est blessé.',
  'Changer de créature prend le tour. Un Éclaireur frappe plus fort à son entrée, un Gardien encaisse mieux à la sienne.',
  '« Auto » laisse l’IA finir le combat à votre place.',
] as const;

/** Aide-mémoire du combat, replié par défaut pour ne pas gêner les habitués. */
export function BattleHelp() {
  const [open, setOpen] = useState(false);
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
        <View className="bg-muted gap-2 rounded-lg p-3">
          {TIPS.map((tip) => (
            <Text key={tip} className="text-sm">{`• ${tip}`}</Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}
