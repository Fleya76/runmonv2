import {
  type BestiaryStatus,
  bestiaryStatus,
  findSpecies,
  RARITY_LABELS,
  type SpeciesDefinition,
  STAT_KEYS,
  STAT_LABELS,
} from '@runmon/game-core';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { CreatureAvatar } from '@/shared/components/creature-avatar';
import { Pill } from '@/shared/components/pill';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ProgressBar } from '@/shared/components/progress-bar';
import { QueryState } from '@/shared/components/query-state';
import { TypeBadge } from '@/shared/components/type-badge';
import { Text } from '@/shared/components/ui/text';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { RARITY_STYLE } from '@/shared/lib/rarity-style';
import { cn } from '@/shared/lib/utils';
import { type BestiaryProgressDto, evolutionLine, speciesNumber, whereToFind } from '../bestiary';
import { useBestiary, useCreatures } from '../creatures-queries';
import { speciesHref } from './bestiary-grid';
import { CreatureCard } from './creature-card';

const STATUS_LABELS: Record<BestiaryStatus, string> = {
  unknown: 'Inconnue',
  seen: 'Vue',
  caught: 'Capturée',
};

/**
 * Fiche d'espèce du Bestiaire (ADR 0030). Ce qu'elle dévoile dépend de l'état :
 * inconnue → type et indice ; vue → nom, rareté, animal ; capturée → stats,
 * évolution et créatures possédées.
 */
export function SpeciesDetail({ speciesId }: { speciesId: string }) {
  const { data, error, isPending, refetch } = useBestiary();
  const species = findSpecies(speciesId);
  if (!data) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel="Chargement du Bestiaire"
      />
    );
  }
  if (!species) {
    return (
      <PixelFrame variant="inset" contentClassName="p-4">
        <Text variant="muted">
          Espèce inconnue de cette version de l’application : mettez-la à jour pour la découvrir.
        </Text>
      </PixelFrame>
    );
  }
  return <SpeciesView species={species} progress={data} />;
}

function SpeciesView({
  species,
  progress,
}: {
  species: SpeciesDefinition;
  progress: BestiaryProgressDto;
}) {
  const status = bestiaryStatus(progress, species.id);
  const known = status !== 'unknown';
  const caught = status === 'caught';

  return (
    <View className="gap-5">
      <PixelFrame
        variant="tile"
        ring={caught ? RARITY_STYLE[species.rarity].ring : 'none'}
        raised
        contentClassName={cn(
          'h-56 items-center justify-end overflow-hidden pb-4',
          known ? ELEMENT_STYLE[species.type].shadeClass : 'bg-night-800',
        )}
      >
        <View className="bg-night-950/40 absolute bottom-6 h-4 w-40" />
        <CreatureAvatar speciesId={species.id} size={192} silhouette={!caught} />
        <View className="absolute left-2 top-2">
          <TypeBadge type={species.type} />
        </View>
        <View className="absolute right-2 top-2">
          <Pill label={STATUS_LABELS[status]} tone={caught ? 'primary' : 'muted'} />
        </View>
      </PixelFrame>

      <View className="gap-1">
        <Text variant="micro">{speciesNumber(species.id)}</Text>
        <View className="flex-row flex-wrap items-baseline justify-between gap-2">
          <Text variant="h1">{known ? species.name : '???'}</Text>
          {known ? (
            <Pill label={RARITY_LABELS[species.rarity]} tone={RARITY_STYLE[species.rarity].tone} />
          ) : null}
        </View>
        {known ? <Text variant="muted">{`Inspirée de : ${species.animal}`}</Text> : null}
      </View>

      <PixelFrame variant="paper" contentClassName="gap-1 p-4">
        <Text variant="label" className="text-night-900">
          Où la trouver
        </Text>
        <Text className="text-night-900">{whereToFind(species, progress)}</Text>
      </PixelFrame>

      {known ? <Line species={species} progress={progress} /> : null}
      {caught ? <BaseStats species={species} /> : null}
      {caught ? <Owned species={species} /> : null}
      {!caught ? (
        <Text variant="muted">
          {known
            ? 'Capturez-en une pour découvrir ses stats de base.'
            : 'Croisez-la au détour d’une sortie pour en apprendre plus.'}
        </Text>
      ) : null}
    </View>
  );
}

/** Ligne évolutive : chaque forme selon ce que le joueur en connaît. */
function Line({
  species,
  progress,
}: {
  species: SpeciesDefinition;
  progress: BestiaryProgressDto;
}) {
  const router = useRouter();
  const line = evolutionLine(species.id);
  if (line.length < 2) return null;
  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <Text variant="h4">Évolution</Text>
      <View className="flex-row flex-wrap items-center justify-center gap-2">
        {line.map((form, index) => {
          const status = bestiaryStatus(progress, form.id);
          const name = status === 'unknown' ? '???' : form.name;
          return (
            <View key={form.id} className="flex-row items-center gap-2">
              {index > 0 ? (
                <Text className="font-pixel-bold text-gold text-xl" aria-hidden>
                  ›
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`${name}, ${STATUS_LABELS[status].toLowerCase()}`}
                accessibilityState={{ selected: form.id === species.id }}
                disabled={form.id === species.id}
                onPress={() => router.replace(speciesHref(form.id))}
                className="items-center active:opacity-80"
              >
                <CreatureAvatar speciesId={form.id} size={64} silhouette={status !== 'caught'} />
                <Text
                  variant="small"
                  className={form.id === species.id ? 'text-ember-light' : 'text-night-200'}
                >
                  {name}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      {species.evolvesTo && species.evolveLevel !== null && species.evolveCondition ? (
        <Text variant="muted">
          {`Évolue au niveau ${species.evolveLevel} : ${species.evolveCondition.description}`}
        </Text>
      ) : null}
    </PixelFrame>
  );
}

/** Stats de base de l'espèce (niveau 1, sans entraînement), relatives à la plus forte. */
function BaseStats({ species }: { species: SpeciesDefinition }) {
  const best = Math.max(1, ...STAT_KEYS.map((key) => species.baseStats[key]));
  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <Text variant="h4">Stats de base</Text>
      {STAT_KEYS.map((key) => (
        <View key={key} className="gap-1">
          <View className="flex-row items-baseline justify-between gap-2">
            <Text variant="label" className="text-paper">
              {`${STAT_LABELS[key].short} · ${STAT_LABELS[key].name}`}
            </Text>
            <Text variant="number" className="text-paper">
              {species.baseStats[key]}
            </Text>
          </View>
          <ProgressBar
            value={species.baseStats[key] / best}
            label={`${STAT_LABELS[key].name} de base : ${species.baseStats[key]}`}
          />
        </View>
      ))}
    </PixelFrame>
  );
}

/** Créatures de cette espèce dans la collection (une forme passée peut n'en avoir aucune). */
function Owned({ species }: { species: SpeciesDefinition }) {
  const { data } = useCreatures();
  const owned = (data ?? []).filter((creature) => creature.speciesId === species.id);
  if (!data) return null;
  return (
    <View className="gap-2">
      <Text variant="h4">
        {owned.length > 0
          ? `Dans votre collection (${owned.length})`
          : 'Plus dans votre collection'}
      </Text>
      {owned.length === 0 ? (
        <Text variant="muted">Vos créatures de cette espèce ont évolué depuis.</Text>
      ) : null}
      {owned.map((creature) => (
        <CreatureCard key={creature.id} creature={creature} />
      ))}
    </View>
  );
}
