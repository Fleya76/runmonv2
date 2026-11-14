import { ACTIVITY_MAX_POINTS } from '@runmon/contracts';
import { parseGpx, thinTrack } from '@runmon/game-core';
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useRouter } from 'expo-router';
import { Upload } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Banner } from '@/shared/components/banner';
import { Button } from '@/shared/components/ui/button';
import { Text } from '@/shared/components/ui/text';
import { describeApiError } from '@/shared/lib/form-errors';
import { useColors } from '@/shared/lib/theme';
import { useSubmitActivity } from '../run-queries';

const FILE_ERRORS = {
  NO_TRACK_POINTS: 'Ce fichier ne contient pas de trace GPX.',
  NO_TIMESTAMPS: 'Cette trace n’est pas datée : impossible de mesurer la sortie.',
  UNREADABLE: 'Impossible de lire ce fichier.',
} as const;

/**
 * Import d'une sortie enregistrée ailleurs (montre, autre application). Le
 * fichier est lu sur le téléphone ; seuls les points de la trace sont envoyés.
 */
export function GpxImport() {
  const router = useRouter();
  const colors = useColors();
  const submit = useSubmitActivity();
  const [reading, setReading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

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
      setFileError(FILE_ERRORS.UNREADABLE);
      return;
    } finally {
      setReading(false);
    }
    const parsed = parseGpx(xml);
    if (!parsed.ok) {
      setFileError(FILE_ERRORS[parsed.error]);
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
      <Button variant="outline" pending={reading || submit.isPending} onPress={() => void pick()}>
        <Upload size={18} color={colors.foreground} aria-hidden />
        <Text>Importer un fichier GPX</Text>
      </Button>
      <Text variant="muted">
        Une trace importée compte pour l’XP, les ressources et les rencontres, mais ne capture pas
        de territoire.
      </Text>
    </View>
  );
}
