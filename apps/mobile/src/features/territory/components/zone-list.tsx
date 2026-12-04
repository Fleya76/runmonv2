import type { AiProfileDto, Zone } from '@runmon/contracts';
import { AI_PROFILES } from '@runmon/game-core';
import { useState } from 'react';
import { View } from 'react-native';
import { CreatureAvatar, speciesInfo, useCreatures } from '@/features/creatures';
import { Banner } from '@/shared/components/banner';
import { Choice } from '@/shared/components/choice';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { QueryState } from '@/shared/components/query-state';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { commonMessages } from '@/shared/i18n/common';
import { gameVocabulary } from '@/shared/i18n/game';
import { useMessages } from '@/shared/i18n/messages';
import { describeApiError } from '@/shared/lib/form-errors';
import { formatTimeLeft } from '@/shared/lib/format';
import { useUpdateZoneDefense, useZones } from '../territory-queries';
import { territoryMessages } from '../i18n';
import { garrisonText } from '../territory-text';

function DefenseEditor({
  zone,
  onDone,
  onSaved,
}: {
  zone: Zone;
  onDone: () => void;
  onSaved: () => void;
}) {
  const creatures = useCreatures();
  const update = useUpdateZoneDefense(zone.id);
  const [defender, setDefender] = useState<string | null>(zone.defenderCreatureId);
  const [profile, setProfile] = useState<AiProfileDto>(zone.aiProfile);
  const team = creatures.data?.filter((creature) => creature.location === 'team') ?? [];
  const t = useMessages(territoryMessages).zones;
  const common = useMessages(commonMessages);
  const profiles = gameVocabulary().aiProfiles;

  // Équipe pas encore chargée : ne pas laisser croire qu'« Aucun défenseur » est le seul choix.
  if (!creatures.data) {
    return (
      <QueryState
        isPending={creatures.isPending}
        error={creatures.error}
        onRetry={() => void creatures.refetch()}
        loadingLabel={t.loadingTeam}
      />
    );
  }

  return (
    <View className="gap-4">
      <View accessibilityRole="radiogroup" accessibilityLabel={t.defender} className="gap-2">
        <Text variant="label">{t.defender}</Text>
        <Text variant="muted">{t.teamOnly}</Text>
        {team.map((creature) => (
          <Choice
            key={creature.id}
            label={speciesInfo(creature.speciesId).name}
            detail={t.level(creature.level)}
            selected={defender === creature.id}
            onPress={() => setDefender(creature.id)}
          />
        ))}
        <Choice
          label={t.noDefender}
          detail={t.noDefenderDetail}
          selected={defender === null}
          onPress={() => setDefender(null)}
        />
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={t.strategy} className="gap-2">
        <Text variant="label">{t.aiStrategy}</Text>
        {AI_PROFILES.map((option) => (
          <Choice
            key={option}
            label={profiles[option].name}
            detail={profiles[option].description}
            selected={profile === option}
            onPress={() => setProfile(option)}
          />
        ))}
      </View>
      {update.error ? <Banner tone="error" message={describeApiError(update.error)} /> : null}
      <Button
        pending={update.isPending}
        onPress={() =>
          update.mutate(
            { defenderCreatureId: defender, aiProfile: profile },
            { onSuccess: onSaved },
          )
        }
      >
        <Text>{common.save}</Text>
      </Button>
      <Button variant="ghost" disabled={update.isPending} onPress={onDone}>
        <Text>{common.cancel}</Text>
      </Button>
    </View>
  );
}

/** Temps de bouclier restant ; `null` si la zone n'est pas protégée. */
function shieldLeft(zone: Zone): string | null {
  if (!zone.shieldUntil || Date.parse(zone.shieldUntil) <= Date.now()) return null;
  return formatTimeLeft(zone.shieldUntil);
}

function ZoneCard({ zone, focused }: { zone: Zone; focused: boolean }) {
  const creatures = useCreatures();
  // Arrivé depuis l'alerte de la carte : la défense s'ouvre directement.
  const [editing, setEditing] = useState(focused);
  const [saved, setSaved] = useState(false);
  const defender = creatures.data?.find((creature) => creature.id === zone.defenderCreatureId);
  const shield = shieldLeft(zone);
  const t = useMessages(territoryMessages).zones;

  return (
    <PixelFrame variant="panel" ring="sky" raised contentClassName="gap-3 p-4">
      <View className="flex-row items-center gap-3">
        {defender ? (
          <CreatureAvatar speciesId={defender.speciesId} size={64} />
        ) : (
          <GameIcon name="hex" size={48} />
        )}
        <Text variant="h4" className="flex-1">
          {t.size(zone.cellCount)}
        </Text>
      </View>
      <Text variant="muted">
        {defender
          ? t.defendedBy(
              speciesInfo(defender.speciesId).name,
              gameVocabulary().aiProfiles[zone.aiProfile].name,
            )
          : t.undefended}
      </Text>
      {zone.vulnerable ? (
        <Banner tone="warning" message={garrisonText(zone)} />
      ) : (
        <Text variant="muted">{garrisonText(zone)}</Text>
      )}
      {shield ? <Text variant="muted">{t.shield(shield)}</Text> : null}
      {saved && !editing ? <Banner tone="success" message={t.saved} /> : null}
      {editing ? (
        <DefenseEditor
          zone={zone}
          onDone={() => setEditing(false)}
          onSaved={() => {
            setSaved(true);
            setEditing(false);
          }}
        />
      ) : (
        <Button
          variant="secondary"
          onPress={() => {
            setSaved(false);
            setEditing(true);
          }}
        >
          <Text>{t.edit}</Text>
        </Button>
      )}
    </PixelFrame>
  );
}

/** `focusZoneId` : zone touchée sur la carte, affichée en tête avec sa défense ouverte. */
export function ZoneList({ focusZoneId }: { focusZoneId?: string }) {
  const { data, error, isPending, refetch } = useZones();
  const t = useMessages(territoryMessages).zones;
  if (!data) {
    return (
      <QueryState
        isPending={isPending}
        error={error}
        onRetry={() => void refetch()}
        loadingLabel={t.loading}
      />
    );
  }
  if (data.length === 0) {
    return (
      <PixelFrame variant="inset" contentClassName="items-center gap-2 p-6">
        <GameIcon name="hex" size={48} />
        <Text className="text-muted-foreground text-center">{t.none}</Text>
      </PixelFrame>
    );
  }
  const zones = focusZoneId
    ? [
        ...data.filter((zone) => zone.id === focusZoneId),
        ...data.filter((zone) => zone.id !== focusZoneId),
      ]
    : data;
  return (
    <View className="gap-3">
      {zones.map((zone) => (
        <ZoneCard key={zone.id} zone={zone} focused={zone.id === focusZoneId} />
      ))}
    </View>
  );
}
