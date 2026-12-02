import type { Player } from '@runmon/contracts';
import { ELEMENT_LABELS, ELEMENT_TYPES } from '@runmon/game-core';
import { View } from 'react-native';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ResourceChip } from '@/shared/components/resource-chip';
import { Text } from '@/shared/components/ui/text';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { formatDistance, formatNumber } from '@/shared/lib/format';

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <PixelFrame
      variant="panel"
      accessible
      accessibilityLabel={`${label} : ${value}`}
      className="flex-1"
      contentClassName="gap-1 p-3"
    >
      <Text variant="number" className="text-paper">
        {value}
      </Text>
      <Text variant="muted">{label}</Text>
    </PixelFrame>
  );
}

/** Essences du joueur, dans l'ordre des types ; rien tant qu'il n'en a aucune. */
function EssenceBalance({ essences }: { essences: Player['essences'] }) {
  const owned = ELEMENT_TYPES.filter((type) => (essences[type] ?? 0) > 0);
  if (owned.length === 0) return null;
  return (
    <View accessibilityLabel="Vos Essences" className="flex-row flex-wrap gap-2">
      {owned.map((type) => (
        <ResourceChip
          key={type}
          icon={ELEMENT_STYLE[type].icon}
          value={formatNumber(essences[type] ?? 0)}
          label={`${formatNumber(essences[type] ?? 0)} Essences ${ELEMENT_LABELS[type]}`}
        />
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
      <Text variant="muted">
        {player.restWeeks > 0
          ? 'Semaine de repos en réserve : la prochaine semaine sans sortie ne cassera pas votre série.'
          : 'Toutes les 4 semaines actives, vous gagnez une semaine de repos qui protège votre série.'}
      </Text>
      <EssenceBalance essences={player.essences} />
    </View>
  );
}
