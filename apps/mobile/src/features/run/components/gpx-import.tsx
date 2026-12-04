import { ACTIVITY_MAX_POINTS } from '@runmon/contracts';
import { parseGpx, thinTrack } from '@runmon/game-core';
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { GameIcon } from '@/shared/components/game-icon';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { useMessages } from '@/shared/i18n/messages';
import { describeApiError } from '@/shared/lib/form-errors';
import { runMessages } from '../i18n';
import { useSubmitActivity } from '../run-queries';

/**
 * Import d'une sortie enregistrée ailleurs (montre, autre application). Le
 * fichier est lu sur le téléphone ; seuls les points de la trace sont envoyés.
 */
export function GpxImport() {
  const router = useRouter();
  const submit = useSubmitActivity();
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const t = useMessages(runMessages).gpx;

  const pick = async () => {
    setFileError(null);
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/gpx+xml', 'application/xml', 'text/xml', '*/*'],
      copyToCacheDirectory: true,
    });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;

    setReading(true);
    let xml: string;
    try {
      xml = await new File(asset.uri).text();
    } catch {
      setFileError(t.errors.UNREADABLE);
      return;
    } finally {
      setReading(false);
    }
    const parsed = parseGpx(xml);
    if (!parsed.ok) {
      setFileError(t.errors[parsed.error]);
      return;
    }
    submit.mutate(
      {
        clientId: Crypto.randomUUID(),
        kind: 'run',
        source: 'gpx',
        points: thinTrack(parsed.points, ACTIVITY_MAX_POINTS),
      },
      {
        onSuccess: (result) =>
          router.push({
            pathname: '/activity/[activityId]',
            params: { activityId: result.activity.id },
          }),
      },
    );
  };

  const error = fileError ?? (submit.error ? describeApiError(submit.error) : null);
  return (
    <View className="gap-2">
      {error ? <Banner tone="error" message={error} /> : null}
      <Button variant="secondary" pending={reading || submit.isPending} onPress={() => void pick()}>
        <GameIcon name="scroll" size={24} />
        <Text>{t.import}</Text>
      </Button>
      <Text variant="muted">{t.hint}</Text>
    </View>
  );
}
