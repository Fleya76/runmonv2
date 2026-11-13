import type { Creature } from '@runmon/contracts';
import { Link } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Pill } from '@/shared/components/pill';
import { ProgressBar } from '@/shared/components/progress-bar';
import { Text } from '@/shared/components/ui/text';
import { cn } from '@/shared/lib/utils';
import { speciesInfo } from '../species-info';

/** Pastille provisoire en attendant les illustrations : l'initiale de l'espèce. */
export function CreatureAvatar({
  speciesId,
  large = false,
}: {
  speciesId: string;
  large?: boolean;
}) {
  const { name } = speciesInfo(speciesId);
  return (
    <View
      aria-hidden
      className={cn(
        'bg-secondary items-center justify-center rounded-full',
        large ? 'h-20 w-20' : 'h-12 w-12',
      )}
    >
      <Text className={cn('font-bold', large ? 'text-2xl' : 'text-lg')}>{name.charAt(0)}</Text>
    </View>
  );
}

export function levelProgressValue(creature: Creature): number {
  return creature.xpForNextLevel > 0 ? creature.xpIntoLevel / creature.xpForNextLevel : 1;
}

export function CreatureCard({ creature }: { creature: Creature }) {
  const { name, typeLabel } = speciesInfo(creature.speciesId);
  const label = [
    name,
    `niveau ${creature.level}`,
    typeLabel,
    creature.isActive ? 'active' : null,
    creature.evolution.canEvolve ? 'peut évoluer' : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <Link
      href={{ pathname: '/creature/[creatureId]', params: { creatureId: creature.id } }}
      asChild
    >
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={label}
        className={cn(
          'bg-card active:bg-accent min-h-11 flex-row items-center gap-4 rounded-lg border p-4',
          creature.isActive ? 'border-primary' : 'border-border',
        )}
      >
        <CreatureAvatar speciesId={creature.speciesId} />
        <View className="flex-1 gap-2">
          <View className="flex-row flex-wrap items-center gap-2">
            <Text className="text-lg font-bold">{name}</Text>
            <Text className="text-muted-foreground">{`Niv. ${creature.level}`}</Text>
          </View>
          <View className="flex-row flex-wrap gap-2">
            {typeLabel ? <Pill label={typeLabel} /> : null}
            {creature.isActive ? <Pill label="Active" tone="primary" /> : null}
            {creature.evolution.canEvolve ? <Pill label="Peut évoluer" tone="primary" /> : null}
          </View>
          <ProgressBar value={levelProgressValue(creature)} label="Progression du niveau" />
        </View>
      </Pressable>
    </Link>
  );
}
