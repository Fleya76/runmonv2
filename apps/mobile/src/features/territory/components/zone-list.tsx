import type { AiProfileDto, Zone } from '@runmon/contracts';
import { AI_PROFILE_LABELS, AI_PROFILES } from '@runmon/game-core';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { speciesInfo, useCreatures } from '@/features/creatures';
import { Banner } from '@/shared/components/banner';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { formatTimeLeft } from '@/shared/lib/format';
import { cn } from '@/shared/lib/utils';
import { useUpdateZoneDefense, useZones } from '../territory-queries';

function Choice({
  label,
  detail,
  selected,
  onPress,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityHint={detail}
      onPress={onPress}
      className={cn(
        'bg-card active:bg-accent min-h-11 justify-center rounded-lg border-2 px-3 py-2',
        selected ? 'border-primary' : 'border-border',
      )}
    >
      <Text className="font-medium">{label}</Text>
      {detail ? <Text variant="muted">{detail}</Text> : null}
    </Pressable>
  );
}

function DefenseEditor({ zone, onDone }: { zone: Zone; onDone: () => void }) {
  const creatures = useCreatures();
  const update = useUpdateZoneDefense(zone.id);
  const [defender, setDefender] = useState<string | null>(zone.defenderCreatureId);
  const [profile, setProfile] = useState<AiProfileDto>(zone.aiProfile);
  const team = creatures.data?.filter((creature) => creature.location === 'team') ?? [];

  return (
    <View className="gap-4">
      <View accessibilityRole="radiogroup" accessibilityLabel="Défenseur" className="gap-2">
        <Text className="font-medium">Défenseur</Text>
        {team.map((creature) => (
          <Choice
            key={creature.id}
            label={speciesInfo(creature.speciesId).name}
            detail={`Niv. ${creature.level}`}
            selected={defender === creature.id}
            onPress={() => setDefender(creature.id)}
          />
        ))}
        <Choice
          label="Aucun défenseur"
          detail="La zone se prend alors sans combat."
          selected={defender === null}
          onPress={() => setDefender(null)}
        />
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Stratégie" className="gap-2">
        <Text className="font-medium">Stratégie de l’IA</Text>
        {AI_PROFILES.map((option) => (
          <Choice
            key={option}
            label={AI_PROFILE_LABELS[option].name}
            detail={AI_PROFILE_LABELS[option].description}
            selected={profile === option}
            onPress={() => setProfile(option)}
          />
        ))}
      </View>
      {update.error ? <Banner tone="error" message={describeApiError(update.error)} /> : null}
      <Button
        pending={update.isPending}
        onPress={() =>
          update.mutate({ defenderCreatureId: defender, aiProfile: profile }, { onSuccess: onDone })
        }
      >
        <Text>Enregistrer</Text>
      </Button>
      <Button variant="ghost" disabled={update.isPending} onPress={onDone}>
        <Text>Annuler</Text>
      </Button>
    </View>
  );
}

/** Temps de bouclier restant ; `null` si la zone n'est pas protégée. */
function shieldLeft(zone: Zone): string | null {
  if (!zone.shieldUntil || Date.parse(zone.shieldUntil) <= Date.now()) return null;
  return formatTimeLeft(zone.shieldUntil);
}

function ZoneCard({ zone }: { zone: Zone }) {
  const creatures = useCreatures();
  const [editing, setEditing] = useState(false);
  const defender = creatures.data?.find((creature) => creature.id === zone.defenderCreatureId);
  const shield = shieldLeft(zone);

  return (
    <View className="bg-card border-border gap-3 rounded-xl border p-4">
      <Text className="font-bold">
        {zone.cellCount > 1 ? `Zone de ${zone.cellCount} cellules` : 'Zone d’une cellule'}
      </Text>
      <Text variant="muted">
        {defender
          ? `Défendue par ${speciesInfo(defender.speciesId).name} (${AI_PROFILE_LABELS[zone.aiProfile].name})`
          : 'Sans défenseur : elle se prend sans combat.'}
      </Text>
      {shield ? <Text variant="muted">{`Bouclier encore ${shield}`}</Text> : null}
      {editing ? (
        <DefenseEditor zone={zone} onDone={() => setEditing(false)} />
      ) : (
        <Button variant="outline" onPress={() => setEditing(true)}>
          <Text>Modifier la défense</Text>
        </Button>
      )}
    </View>
  );
}

export function ZoneList() {
  const { data, error, isPending, refetch } = useZones();
  if (!data) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel="Chargement des zones"
      />
    );
  }
  if (data.length === 0) {
    return (
      <Text variant="muted">
        Aucune zone pour l’instant. Chaque cellule où vous courez au moins 150 m devient la vôtre.
      </Text>
    );
  }
  return (
    <View className="gap-3">
      {data.map((zone) => (
        <ZoneCard key={zone.id} zone={zone} />
      ))}
    </View>
  );
}
