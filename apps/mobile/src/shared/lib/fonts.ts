import {
  PixelifySans_500Medium,
  PixelifySans_600SemiBold,
  PixelifySans_700Bold,
} from '@expo-google-fonts/pixelify-sans';
import { Silkscreen_400Regular } from '@expo-google-fonts/silkscreen';
import { useFonts } from 'expo-font';

/**
 * Polices Pixel Art (licence OFL), embarquées dans le bundle. Les noms sont ceux
 * des familles `font-pixel*` et `font-micro` de tailwind.config.ts.
 *
 * Renvoie `true` quand elles sont prêtes, ou si leur chargement a échoué : le jeu
 * s'affiche alors avec la police système plutôt que de rester bloqué.
 */
export function useGameFonts(): boolean {
  const [loaded, error] = useFonts({
    PixelifySans_500Medium,
    PixelifySans_600SemiBold,
    PixelifySans_700Bold,
    Silkscreen_400Regular,
  });
  return loaded || error !== null;
}
