import type { TerritoryOutcome } from '@runmon/contracts';
import { View } from 'react-native';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/components/ui/card';
import { Text } from '@/shared/components/ui/text';
import { SiegeCard } from './siege-card';

function plural(count: number, one: string, many: string): string {
  return `${count} ${count > 1 ? many : one}`;
}

/** Ce que la sortie a changé sur la carte (écran de résultat). */
export function TerritoryOutcomeCard({ outcome }: { outcome: TerritoryOutcome }) {
  const lines = [
    outcome.capturedCells > 0
      ? `${plural(outcome.capturedCells, 'cellule capturée', 'cellules capturées')}`
      : null,
    outcome.takenCells > 0
      ? `${plural(outcome.takenCells, 'cellule prise', 'cellules prises')} à une zone sans défenseur`
      : null,
    outcome.refreshedCells > 0
      ? `${plural(outcome.refreshedCells, 'cellule entretenue', 'cellules entretenues')} (30 jours de plus)`
      : null,
  ].filter((line) => line !== null);

  if (lines.length === 0 && outcome.sieges.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Territoire</CardTitle>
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
