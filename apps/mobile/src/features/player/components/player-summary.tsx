import type { Player } from '@runmon/contracts';
import { ELEMENT_LABELS, ELEMENT_TYPES } from '@runmon/game-core';
import { View } from 'react-native';
import { Pill } from '@/shared/components/pill';
import { Text } from '@/shared/components/ui/text';
import { formatDistance, formatNumber } from '@/shared/lib/format';

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="bg-card border-border flex-1 gap-1 rounded-lg border p-3">
      <Text className="text-lg font-bold">{value}</Text>
      <Text variant="muted">{label}</Text>
    </View>
  );
}

/** Essences du joueur, dans l'ordre des types ; rien tant qu'il n'en a aucune. */
function EssenceBalance({ essences }: { essences: Player['essences'] }) {
  const owned = ELEMENT_TYPES.filter((type) => (essences[type] ?? 0) > 0);
  if (owned.length === 0) return null;
  return (
    <View accessibilityLabel="Vos Essences" className="flex-row flex-wrap gap-2">
      {owned.map((type) => (
        <Pill key={type} label={`${ELEMENT_LABELS[type]} · ${formatNumber(essences[type] ?? 0)}`} />
      ))}
    </View>
  );
}

export function PlayerSummary({ player }: { player: Player }) {
  return (
    <View className="gap-3">
      <View className="flex-row gap-3">
        <Stat label="Sorties" value={formatNumber(player.totals.activities)} />
        <Stat label="Parcourus" value={formatDistance(player.totals.distanceM)} />
        <Stat
          label={player.streakWeeks > 1 ? 'Semaines actives' : 'Semaine active'}
          value={formatNumber(player.streakWeeks)}
        />
      </View>
      <View className="flex-row gap-3">
        <Stat label="Foulées" value={formatNumber(player.foulees)} />
        <Stat
          label="XP du jour, sans courir"
          value={`${formatNumber(player.homeXp.today)} / ${formatNumber(player.homeXp.cap)}`}
        />
      </View>
      <EssenceBalance essences={player.essences} />
    </View>
  );
}
