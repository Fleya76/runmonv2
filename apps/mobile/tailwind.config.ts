// Tailwind CSS 3.4 : NativeWind v4 ne supporte pas Tailwind v4 (voir docs/decisions/0007).
import { colorTokens, kebab, tokens } from '@runmon/ui';
// @ts-expect-error -- nativewind/preset est publié avec un .d.ts vide (pas de déclaration de module).
import nativewindPreset from 'nativewind/preset';
import type { Config } from 'tailwindcss';

const px = (value: number) => `${value}px`;

/** `night950` → `night-950`, `emberLight` → `ember-light` (classes `bg-night-950`, `text-ember-light`…). */
const pixelClass = (name: string) => kebab(name.replace(/([a-z])(\d)/, '$1-$2'));

/**
 * Polices du jeu, chargées par `useGameFonts` (src/shared/lib/fonts.ts). Une famille par graisse :
 * Android ne synthétise pas les graisses d'une police embarquée, ne pas ajouter `font-bold`.
 */
const fontFamilies = {
  pixel: ['PixelifySans_500Medium'],
  'pixel-semibold': ['PixelifySans_600SemiBold'],
  'pixel-bold': ['PixelifySans_700Bold'],
  micro: ['Silkscreen_400Regular'],
};

export default {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [nativewindPreset as Config],
  theme: {
    extend: {
      // Variables posées par `ThemeProvider` (src/shared/lib/theme.tsx), en canaux RGB
      // pour que les opacités (`bg-primary/90`) fonctionnent.
      colors: {
        ...Object.fromEntries(
          colorTokens.map((name) => [kebab(name), `rgb(var(--${kebab(name)}) / <alpha-value>)`]),
        ),
        // Palette Pixel Art : un seul thème, valeurs fixes.
        ...Object.fromEntries(
          Object.entries(tokens.pixel).map(([name, value]) => [pixelClass(name), value]),
        ),
      },
      fontFamily: fontFamilies,
      borderRadius: Object.fromEntries(
        Object.entries(tokens.radius).map(([name, value]) => [name, px(value)]),
      ),
      fontSize: Object.fromEntries(
        Object.entries(tokens.fontSize).map(([name, [size, lineHeight]]) => [
          name,
          [px(size), px(lineHeight)],
        ]),
      ),
    },
  },
} satisfies Config;
