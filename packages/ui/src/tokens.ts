/**
 * Design tokens : source unique des couleurs, rayons et typographies du web et
 * du mobile. Les composants, eux, restent propres à chaque plateforme
 * (shadcn/ui sur le web, React Native Reusables sur le mobile).
 *
 * Les noms de couleurs suivent la convention shadcn/ui (`background`,
 * `foreground`, `primary`, `primary-foreground`…) : les composants des deux
 * bibliothèques les utilisent tels quels. Contrastes vérifiés par les tests
 * (AA : 4,5:1 pour le texte, 3:1 pour les bordures de champ et l'anneau de focus).
 */
const light = {
  background: '#f7f7f5',
  foreground: '#1c1c1a',
  card: '#ffffff',
  cardForeground: '#1c1c1a',
  popover: '#ffffff',
  popoverForeground: '#1c1c1a',
  primary: '#2f5bd3',
  primaryForeground: '#ffffff',
  secondary: '#ececea',
  secondaryForeground: '#1c1c1a',
  muted: '#ececea',
  mutedForeground: '#5c5c57',
  accent: '#ececea',
  accentForeground: '#1c1c1a',
  destructive: '#b42318',
  destructiveForeground: '#ffffff',
  success: '#1e7a3c',
  /** Bordures décoratives (cartes, séparateurs). */
  border: '#d9d9d4',
  /** Bordures des champs : assez contrastées pour être repérées (WCAG 1.4.11). */
  input: '#8a8a84',
  ring: '#2f5bd3',
} as const;

const dark: Record<keyof typeof light, string> = {
  background: '#141413',
  foreground: '#f2f2ef',
  card: '#1f1f1d',
  cardForeground: '#f2f2ef',
  popover: '#1f1f1d',
  popoverForeground: '#f2f2ef',
  primary: '#7c9cf0',
  primaryForeground: '#0d1a3d',
  secondary: '#2a2a27',
  secondaryForeground: '#f2f2ef',
  muted: '#2a2a27',
  mutedForeground: '#a8a8a2',
  accent: '#2a2a27',
  accentForeground: '#f2f2ef',
  destructive: '#f2867c',
  destructiveForeground: '#3d1a17',
  success: '#6fcf8f',
  border: '#3a3a36',
  input: '#6b6b66',
  ring: '#9bb4f4',
};

/**
 * Palette Pixel Art « Crépuscule » (docs/design/direction-artistique.md) :
 * rampes du jeu mobile, d'où dérivent l'interface, les icônes et les sprites.
 * Chaque couleur de rôle a une teinte claire (reflet), de base et sombre (ombre).
 */
const pixel = {
  night950: '#0d0e1f',
  night900: '#16182f',
  night800: '#1f2346',
  night700: '#2b3060',
  night600: '#3e4583',
  night400: '#9aa0d6',
  night200: '#c9cdef',
  paper: '#f6eedb',
  paperShade: '#e3d3ad',
  ink: '#2a2238',
  emberLight: '#ffb26b',
  ember: '#ff7a2f',
  emberDark: '#c24a17',
  goldLight: '#ffe27a',
  gold: '#ffc93c',
  goldDark: '#c98a12',
  leafLight: '#9ff08a',
  leaf: '#4fcf5a',
  leafDark: '#2a8f3e',
  rubyLight: '#ff8a94',
  ruby: '#ff4d5e',
  rubyDark: '#b3243a',
  skyLight: '#8fd3ff',
  sky: '#3fa9ff',
  skyDark: '#1d69c4',
  violetLight: '#d3a6ff',
  violet: '#a86bff',
  violetDark: '#6a3bc0',
  stone: '#a9b0cf',
  bark: '#8a5a33',
  /** Couleurs des types de créatures (une icône les double toujours). */
  typeWater: '#3d8bff',
  typeFire: '#ff6a2b',
  typePlant: '#4fcf5a',
  typeElectric: '#ffd23f',
  typeEarth: '#b98545',
  typeWind: '#8fe3d8',
  typeDark: '#7b4fb8',
  typeEndurance: '#ff5fa2',
  typeSocial: '#8f9bff',
  typeNormal: '#c4c0b4',
} as const;

/**
 * Thème unique du jeu mobile (sombre), aux noms sémantiques partagés : les
 * composants qui utilisent `bg-primary`, `text-muted-foreground`… s'y adaptent.
 */
const game: Record<keyof typeof light, string> = {
  background: pixel.night900,
  foreground: pixel.paper,
  card: pixel.night800,
  cardForeground: pixel.paper,
  popover: pixel.night800,
  popoverForeground: pixel.paper,
  primary: pixel.ember,
  primaryForeground: pixel.night950,
  secondary: pixel.night700,
  secondaryForeground: pixel.paper,
  muted: pixel.night700,
  mutedForeground: pixel.night400,
  accent: pixel.night600,
  accentForeground: pixel.paper,
  destructive: pixel.ruby,
  destructiveForeground: pixel.night950,
  success: pixel.leaf,
  border: pixel.night600,
  input: '#6b72b0',
  ring: pixel.gold,
};

export const tokens = {
  color: { light, dark, game },
  pixel,
  /** Un pixel d'art d'interface vaut 2 dp (bordures, ombres, crans). */
  pixelUnit: 2,
  /**
   * Rayons en pixels, aux noms des classes Tailwind (`rounded-md`…). Les
   * espacements, eux, suivent l'échelle par défaut de Tailwind (pas de 4 px).
   */
  radius: { sm: 6, md: 8, lg: 10, xl: 14 },
  /** Taille et interligne en pixels, aux noms des classes Tailwind (`text-lg`…). */
  fontSize: {
    xs: [12, 16],
    sm: [14, 20],
    base: [16, 24],
    lg: [20, 28],
    xl: [24, 32],
    '2xl': [28, 36],
  },
  /** Zone tactile minimale (WCAG 2.5.8 / recommandations iOS et Android). */
  minTouchTarget: 44,
} as const satisfies {
  color: Record<string, Record<string, string>>;
  pixel: Record<string, string>;
  pixelUnit: number;
  radius: Record<string, number>;
  fontSize: Record<string, readonly [number, number]>;
  minTouchTarget: number;
};

export type ColorScheme = keyof typeof tokens.color;
export type ColorToken = keyof typeof light;

export type PixelColor = keyof typeof pixel;

export const colorTokens = Object.keys(light) as ColorToken[];

/** `primaryForeground` → `primary-foreground` (nom de variable et de classe). */
export function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

const rem = (px: number) => `${px / 16}rem`;

/** `night950` → `night-950`, `emberLight` → `ember-light` : mêmes classes que sur le mobile. */
const pixelName = (name: string) => kebab(name.replace(/([a-z])(\d)/, '$1-$2'));

/**
 * Thème Tailwind CSS v4 du web : variables de couleur (thème sombre selon la
 * préférence système, thème `game` sous `data-theme="game"`) et bloc `@theme`
 * qui en fait des classes (`bg-primary`, `bg-night-800`, `rounded-lg`,
 * `text-xl`…). Écrit dans `dist/theme.css` au build.
 */
export function toTailwindCss(): string {
  const vars = (scheme: ColorScheme) =>
    colorTokens.map((name) => `  --${kebab(name)}: ${tokens.color[scheme][name]};`).join('\n');
  const theme = [
    ...colorTokens.map((name) => `  --color-${kebab(name)}: var(--${kebab(name)});`),
    ...Object.entries(tokens.pixel).map(([name, hex]) => `  --color-${pixelName(name)}: ${hex};`),
    ...Object.entries(tokens.radius).map(([name, px]) => `  --radius-${name}: ${rem(px)};`),
    ...Object.entries(tokens.fontSize).flatMap(([name, [size, lineHeight]]) => [
      `  --text-${name}: ${rem(size)};`,
      `  --text-${name}--line-height: ${rem(lineHeight)};`,
    ]),
  ].join('\n');

  return [
    '/* Généré depuis @runmon/ui (src/tokens.ts) : ne pas modifier à la main. */',
    `:root {\n${vars('light')}\n  --min-touch-target: ${rem(tokens.minTouchTarget)};\n}`,
    `@media (prefers-color-scheme: dark) {\n  :root {\n${vars('dark').replace(/^/gm, '  ')}\n  }\n}`,
    // Identité Pixel Art du jeu (ADR 0027), pour les pages web qui le présentent.
    `[data-theme='game'] {\n  color-scheme: dark;\n${vars('game')}\n}`,
    `@theme inline {\n${theme}\n}`,
    '',
  ].join('\n\n');
}

function rgbChannels(hex: string): string {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');
}

/**
 * Variables de couleur d'un thème pour NativeWind (`vars()`), en canaux RGB
 * pour que les opacités Tailwind (`bg-primary/90`) fonctionnent.
 */
export function toNativeWindVars(scheme: ColorScheme): Record<`--${string}`, string> {
  return Object.fromEntries(
    colorTokens.map((name) => [`--${kebab(name)}`, rgbChannels(tokens.color[scheme][name])]),
  );
}
