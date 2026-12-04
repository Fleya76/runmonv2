import { bestiaryStatus, findSpecies, type SpeciesDefinition, STAT_KEYS } from '@runmon/game-core';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { CreatureAvatar } from '@/shared/components/creature-avatar';
import { GameIcon } from '@/shared/components/game-icon';
import { Pill } from '@/shared/components/pill';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ProgressBar } from '@/shared/components/progress-bar';
import { QueryState } from '@/shared/components/query-state';
import { TypeBadge } from '@/shared/components/type-badge';
import { Text } from '@/shared/components/ui/text';
import { gameVocabulary, runConditionText } from '@/shared/i18n/game';
import { useMessages } from '@/shared/i18n/messages';
import { animalName } from '@/shared/i18n/species-texts';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { RARITY_STYLE } from '@/shared/lib/rarity-style';
import { cn } from '@/shared/lib/utils';
import { type BestiaryProgressDto, evolutionLine, speciesNumber, whereToFind } from '../bestiary';
import { useBestiary, useCreatures } from '../creatures-queries';
import { creatureMessages } from '../i18n';
import { speciesHref } from './bestiary-grid';
import { CreatureCard } from './creature-card';

/**
 * Fiche d'espèce du Bestiaire (ADR 0030). Ce qu'elle dévoile dépend de l'état :
 * inconnue → type et indice ; vue → nom, rareté, animal ; capturée → stats,
 * évolution et créatures possédées.
 */
export function SpeciesDetail({ speciesId }: { speciesId: string }) {
  const { data, error, isPending, refetch } = useBestiary();
  const species = findSpecies(speciesId);
  const t = useMessages(creatureMessages);
  if (!data) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel={t.loadingBestiary}
      />
    );
  }
  if (!species) {
    return (
      <PixelFrame variant="inset" contentClassName="p-4">
        <Text variant="muted">{t.speciesSheet.outdated}</Text>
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
  const t = useMessages(creatureMessages).speciesSheet;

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
          <Pill label={t.status[status]} tone={caught ? 'primary' : 'muted'} />
        </View>
      </PixelFrame>

      <View className="gap-1">
        <Text variant="micro">{speciesNumber(species.id)}</Text>
        <View className="flex-row flex-wrap items-baseline justify-between gap-2">
          <Text variant="h1">{known ? species.name : '???'}</Text>
          {known ? (
            <Pill
              label={gameVocabulary().rarities[species.rarity]}
              tone={RARITY_STYLE[species.rarity].tone}
            />
          ) : null}
        </View>
        {known ? <Text variant="muted">{t.inspiredBy(animalName(species.animal))}</Text> : null}
      </View>

      <PixelFrame variant="paper" contentClassName="gap-1 p-4">
        <Text variant="label" className="text-ink">
          {t.where}
        </Text>
        <Text className="text-ink">{whereToFind(species, progress)}</Text>
      </PixelFrame>

      {known ? <Line species={species} progress={progress} /> : null}
      {caught ? <BaseStats species={species} /> : null}
      {caught ? <Owned species={species} /> : null}
      {!caught ? <Text variant="muted">{known ? t.catchToLearn : t.meetToLearn}</Text> : null}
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
  const t = useMessages(creatureMessages).speciesSheet;
  if (line.length < 2) return null;
  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <Text variant="h4">{t.evolution}</Text>
      <View className="flex-row flex-wrap items-center justify-center gap-2">
        {line.map((form, index) => {
          const status = bestiaryStatus(progress, form.id);
          const name = status === 'unknown' ? '???' : form.name;
          return (
            <View key={form.id} className="flex-row items-center gap-2">
              {index > 0 ? <GameIcon name="next" size={24} /> : null}
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`${name}, ${t.status[status].toLowerCase()}`}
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
          {t.evolvesAt(species.evolveLevel, runConditionText(species.evolveCondition))}
        </Text>
      ) : null}
    </PixelFrame>
  );
}

/** Stats de base de l'espèce (niveau 1, sans entraînement), relatives à la plus forte. */
function BaseStats({ species }: { species: SpeciesDefinition }) {
  const best = Math.max(1, ...STAT_KEYS.map((key) => species.baseStats[key]));
  const t = useMessages(creatureMessages).speciesSheet;
  const stats = gameVocabulary().stats;
  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <Text variant="h4">{t.baseStats}</Text>
      {STAT_KEYS.map((key) => (
        <View key={key} className="gap-1">
          <View className="flex-row items-baseline justify-between gap-2">
            <Text variant="label" className="text-paper">
              {`${stats[key].short} · ${stats[key].name}`}
            </Text>
            <Text variant="number" className="text-paper">
              {species.baseStats[key]}
            </Text>
          </View>
          <ProgressBar
            value={species.baseStats[key] / best}
            label={t.baseStat(stats[key].name, species.baseStats[key])}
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
  const t = useMessages(creatureMessages).speciesSheet;
  if (!data) return null;
  return (
    <View className="gap-2">
      <Text variant="h4">{owned.length > 0 ? t.owned(owned.length) : t.noLongerOwned}</Text>
      {owned.length === 0 ? <Text variant="muted">{t.evolvedSince}</Text> : null}
      {owned.map((creature) => (
        <CreatureCard key={creature.id} creature={creature} />
      ))}
    </View>
  );
}
