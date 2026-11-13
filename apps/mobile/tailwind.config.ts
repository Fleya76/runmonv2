// Tailwind CSS 3.4 : NativeWind v4 ne supporte pas Tailwind v4 (voir docs/decisions/0007).
import { colorTokens, kebab, tokens } from '@runmon/ui';
// @ts-expect-error -- nativewind/preset est publié avec un .d.ts vide (pas de déclaration de module).
import nativewindPreset from 'nativewind/preset';
import type { Config } from 'tailwindcss';

const px = (value: number) => `${value}px`;

export default {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [nativewindPreset as Config],
  theme: {
    extend: {
      // Variables posées par `ThemeProvider` (src/shared/lib/theme.tsx), en canaux RGB
      // pour que les opacités (`bg-primary/90`) fonctionnent.
      colors: Object.fromEntries(
        colorTokens.map((name) => [kebab(name), `rgb(var(--${kebab(name)}) / <alpha-value>)`]),
      ),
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
