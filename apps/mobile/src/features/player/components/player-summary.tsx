import type { Player } from '@runmon/contracts';
import { ELEMENT_TYPES } from '@runmon/game-core';
import { View } from 'react-native';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { ResourceChip } from '@/shared/components/resource-chip';
import { Text } from '@/shared/components/ui/text';
import { commonMessages } from '@/shared/i18n/common';
import { gameVocabulary } from '@/shared/i18n/game';
import { useMessages } from '@/shared/i18n/messages';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { formatDistance, formatNumber } from '@/shared/lib/format';
import { playerMessages } from '../i18n';

function Stat({ label, value }: { label: string; value: string }) {
  const { labelled } = useMessages(commonMessages);
  return (
    <PixelFrame
      variant="panel"
      accessible
      accessibilityLabel={labelled(label, value)}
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
  const t = useMessages(playerMessages).summary;
  const owned = ELEMENT_TYPES.filter((type) => (essences[type] ?? 0) > 0);
  if (owned.length === 0) return null;
  const { elements } = gameVocabulary();
  return (
    <View accessibilityLabel={t.yourEssences} className="flex-row flex-wrap gap-2">
      {owned.map((type) => (
        <ResourceChip
          key={type}
          icon={ELEMENT_STYLE[type].icon}
          value={formatNumber(essences[type] ?? 0)}
          label={t.essencesOfType(formatNumber(essences[type] ?? 0), elements[type])}
        />
      ))}
    </View>
  );
}

export function PlayerSummary({ player }: { player: Player }) {
  const t = useMessages(playerMessages).summary;
  return (
    <View className="gap-3">
      <View className="flex-row gap-3">
        <Stat label={t.runs} value={formatNumber(player.totals.activities)} />
        <Stat label={t.covered} value={formatDistance(player.totals.distanceM)} />
        <Stat label={t.activeWeeks(player.streakWeeks)} value={formatNumber(player.streakWeeks)} />
      </View>
      <View className="flex-row gap-3">
        <Stat label={t.foulees} value={formatNumber(player.foulees)} />
        <Stat
          label={t.homeXp}
          value={`${formatNumber(player.homeXp.today)} / ${formatNumber(player.homeXp.cap)}`}
        />
      </View>
      <Text variant="muted">{player.restWeeks > 0 ? t.restBanked : t.restHint}</Text>
      <EssenceBalance essences={player.essences} />
    </View>
  );
}
