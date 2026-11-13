import type { Player } from '@runmon/contracts';
import { View } from 'react-native';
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

export function PlayerSummary({ player }: { player: Player }) {
  return (
    <View className="flex-row gap-3">
      <Stat label="Sorties" value={formatNumber(player.totals.activities)} />
      <Stat label="Parcourus" value={formatDistance(player.totals.distanceM)} />
      <Stat
        label={player.streakWeeks > 1 ? 'Semaines actives' : 'Semaine active'}
        value={formatNumber(player.streakWeeks)}
      />
    </View>
  );
}
