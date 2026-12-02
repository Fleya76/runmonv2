import type { AiProfileDto, LeagueProfile } from '@runmon/contracts';
import { AI_PROFILE_LABELS, AI_PROFILES, RULES } from '@runmon/game-core';
import { useState } from 'react';
import { View } from 'react-native';
import { CreatureAvatar, speciesInfo, useCreatures } from '@/features/creatures';
import { Banner } from '@/shared/components/banner';
import { Choice } from '@/shared/components/choice';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useLeagueProfile, useUpdateLeagueDefense } from '../league-queries';
import { toggleDefender } from '../league-text';

const MAX = RULES.league.teamSize;

function DefenseEditor({
  profile,
  onSaved,
  onCancel,
}: {
  profile: LeagueProfile;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const creatures = useCreatures();
  const update = useUpdateLeagueDefense();
  const [selected, setSelected] = useState<string[]>(profile.defense.creatureIds);
  const [aiProfile, setAiProfile] = useState<AiProfileDto>(profile.defense.aiProfile);

  // Sans la liste des créatures, rien à cocher : on attend, ou on propose de réessayer.
  if (!creatures.data) {
    return (
      <QueryState
        isPending={creatures.isPending}
        error={creatures.error}
        onRetry={() => void creatures.refetch()}
        loadingLabel="Chargement de vos créatures"
      />
    );
  }

  return (
    <View className="gap-4">
      <View accessibilityRole="list" accessibilityLabel="Créatures de défense" className="gap-2">
        <Text variant="label">{`Créatures (${selected.length} / ${MAX})`}</Text>
        {creatures.data.map((creature) => {
          const checked = selected.includes(creature.id);
          return (
            <Choice
              key={creature.id}
              role="checkbox"
              label={speciesInfo(creature.speciesId).name}
              detail={speciesInfo(creature.speciesId).typeLabel}
              selected={checked}
              disabled={!checked && selected.length >= MAX}
              onPress={() => setSelected((current) => toggleDefender(current, creature.id))}
            />
          );
        })}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Stratégie" className="gap-2">
        <Text variant="label">Stratégie de l’IA</Text>
        {AI_PROFILES.map((option) => (
          <Choice
            key={option}
            label={AI_PROFILE_LABELS[option].name}
            detail={AI_PROFILE_LABELS[option].description}
            selected={aiProfile === option}
            onPress={() => setAiProfile(option)}
          />
        ))}
      </View>
      {update.error ? <Banner tone="error" message={describeApiError(update.error)} /> : null}
      <Button
        disabled={selected.length === 0}
        pending={update.isPending}
        onPress={() => update.mutate({ creatureIds: selected, aiProfile }, { onSuccess: onSaved })}
      >
        <Text>Enregistrer</Text>
      </Button>
      <Button variant="ghost" disabled={update.isPending} onPress={onCancel}>
        <Text>Annuler</Text>
      </Button>
    </View>
  );
}

/** Équipe que les autres joueurs affrontent quand ils défient le joueur. */
export function LeagueDefense() {
  const { data: profile } = useLeagueProfile();
  const creatures = useCreatures();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  if (!profile) return null;

  const defenders = profile.defense.creatureIds.flatMap((id) => {
    const creature = creatures.data?.find((item) => item.id === id);
    return creature ? [creature] : [];
  });
  const names = defenders.map((creature) => speciesInfo(creature.speciesId).name);

  return (
    <PixelFrame variant="panel" raised contentClassName="gap-3 p-4">
      <Text variant="h4">Équipe de défense</Text>
      {defenders.length > 0 ? (
        <View className="flex-row gap-2" importantForAccessibility="no-hide-descendants">
          {defenders.map((creature) => (
            <CreatureAvatar key={creature.id} speciesId={creature.speciesId} size={64} />
          ))}
        </View>
      ) : null}
      {/* Créatures pas encore chargées : ne pas annoncer à tort la défense par défaut. */}
      {creatures.data || profile.defense.creatureIds.length === 0 ? (
        <Text variant="muted">
          {names.length > 0
            ? `${names.join(', ')} · ${AI_PROFILE_LABELS[profile.defense.aiProfile].name}`
            : 'Par défaut : les premières créatures de votre équipe.'}
        </Text>
      ) : null}
      {saved && !editing ? <Banner tone="success" message="Défense enregistrée." /> : null}
      {editing ? (
        <DefenseEditor
          profile={profile}
          onSaved={() => {
            setEditing(false);
            setSaved(true);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <Button
          variant="secondary"
          onPress={() => {
            setSaved(false);
            setEditing(true);
          }}
        >
          <Text>Modifier la défense</Text>
        </Button>
      )}
    </PixelFrame>
  );
}
