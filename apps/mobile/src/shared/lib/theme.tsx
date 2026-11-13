import { type ColorScheme, toNativeWindVars, tokens } from '@runmon/ui';
import { vars } from 'nativewind';
import type { ReactNode } from 'react';
import { useColorScheme, View } from 'react-native';

const themeVars = {
  light: vars(toNativeWindVars('light')),
  dark: vars(toNativeWindVars('dark')),
};

function useScheme(): ColorScheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

/**
 * Pose les variables de couleur des tokens (`--primary`…) pour le thème système :
 * les classes NativeWind (`bg-primary`, `text-muted-foreground`…) s'y réfèrent.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <View style={themeVars[useScheme()]} className="bg-background flex-1">
      {children}
    </View>
  );
}

/**
 * Couleurs brutes du thème courant, pour les props qui n'acceptent pas de classe
 * (`ActivityIndicator`, `RefreshControl`…). Partout ailleurs, préférer les classes.
 */
export function useColors() {
  return tokens.color[useScheme()];
}
