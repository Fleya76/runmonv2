import type { TerritoryOutcome } from '@runmon/contracts';
import { View } from 'react-native';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { territoryMessages } from '../i18n';
import { SiegeCard } from './siege-card';

/** Ce que la sortie a changé sur la carte (écran de résultat). */
export function TerritoryOutcomeCard({ outcome }: { outcome: TerritoryOutcome }) {
  const t = useMessages(territoryMessages).outcome;
  const lines = [
    outcome.capturedCells > 0 ? t.captured(outcome.capturedCells) : null,
    outcome.takenCells > 0 ? t.taken(outcome.takenCells) : null,
    outcome.refreshedCells > 0 ? t.refreshed(outcome.refreshedCells) : null,
  ].filter((line) => line !== null);

  if (lines.length === 0 && outcome.sieges.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.title}</CardTitle>
      </CardHeader>
      <CardContent className="gap-3">
        {lines.map((line) => (
          <Text key={line}>{line}</Text>
        ))}
        {outcome.sieges.length > 0 ? (
          <View className="gap-3">
            {outcome.sieges.map((siege) => (
              <SiegeCard key={siege.id} siege={siege} />
            ))}
          </View>
        ) : null}
      </CardContent>
    </Card>
  );
}
