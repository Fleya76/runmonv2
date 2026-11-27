import { toNativeWindVars, tokens } from '@runmon/ui';
import { vars } from 'nativewind';
import type { ReactNode } from 'react';
import { View } from 'react-native';

/**
 * Le jeu a un thème unique, sombre (« Crépuscule », docs/design/direction-artistique.md),
 * quel que soit le réglage du système : l'univers et les sprites sont pensés pour ce fond.
 */
const gameVars = vars(toNativeWindVars('game'));

/** Pose les variables de couleur des tokens (`--primary`…) utilisées par les classes NativeWind. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <View style={gameVars} className="bg-background flex-1">
      {children}
    </View>
  );
}

/**
 * Couleurs brutes, pour les props qui n'acceptent pas de classe (`ActivityIndicator`,
 * `RefreshControl`, en-têtes de navigation, tracés SVG…). Partout ailleurs, préférer les classes.
 */
export function useColors() {
  return tokens.color.game;
}

/** Palette Pixel Art brute (icônes et silhouettes dessinées en SVG). */
export const pixelColors = tokens.pixel;
