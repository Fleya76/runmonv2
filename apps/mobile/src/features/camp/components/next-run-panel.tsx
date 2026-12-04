import { View } from 'react-native';
import { GameIcon } from '@/shared/components/game-icon';
import { PixelFrame } from '@/shared/components/pixel-frame';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import type { NextRunPanel as NextRunPanelContent } from '../camp-text';
import { campMessages } from '../i18n';

/**
 * Ce que la prochaine sortie rapporterait, avec l'action « Courir » : l'orange
 * braise signale ce que le joueur peut faire maintenant (direction artistique § 2).
 */
export function NextRunPanel({
  content,
  onRun,
}: {
  content: NextRunPanelContent;
  onRun: () => void;
}) {
  const t = useMessages(campMessages).panel;
  return (
    <PixelFrame ring="ember" contentClassName="gap-3 p-3">
      <View className="flex-row items-center gap-2">
        <GameIcon name="shoe" size={24} />
        <Text variant="h4" className="text-ember-light">
          {content.title}
        </Text>
      </View>
      <View className="gap-2">
        {content.lines.map((line) => (
          <View key={line} className="flex-row items-start gap-2">
            <View className="bg-ember mt-1.5 h-2 w-2" />
            <Text className="text-paper flex-1">{line}</Text>
          </View>
        ))}
      </View>
      <Button size="lg" onPress={onRun} accessibilityLabel={t.runLabel}>
        <Text>{t.run}</Text>
      </Button>
    </PixelFrame>
  );
}
