import { useColors } from './theme';

/** Famille de la police pixel des titres (voir tailwind.config.ts, `font-pixel-semibold`). */
const TITLE_FONT = 'PixelifySans_600SemiBold';

/**
 * En-têtes natifs aux couleurs du jeu : fond de nuit, titre en police pixel, sans
 * ombre ni séparateur (un trait de 2 dp le remplace, comme les cadres).
 */
export function useGameScreenOptions() {
  const colors = useColors();
  return {
    headerStyle: { backgroundColor: colors.background },
    headerShadowVisible: false,
    headerTintColor: colors.foreground,
    headerTitleStyle: { fontFamily: TITLE_FONT, fontSize: 20 },
    headerBackButtonDisplayMode: 'minimal',
    contentStyle: { backgroundColor: colors.background },
  } as const;
}
