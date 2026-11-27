import type { PixelColor } from '@runmon/ui';
import Svg, { Rect } from 'react-native-svg';
import { pixelColors } from '@/shared/lib/theme';
import {
  PIXEL_ICONS,
  type PixelIconName,
  pixelRuns,
  SILHOUETTE_ROWS,
} from '@/shared/lib/pixel-art';

/** Dessin en grille rendu en SVG : net à toute taille multiple de la grille. */
function PixelArt({
  rows,
  palette,
  size,
  label,
}: {
  rows: readonly string[];
  palette: Readonly<Record<string, string>>;
  size: number;
  label?: string;
}) {
  const grid = rows.length;
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${grid} ${grid}`}
      accessible={Boolean(label)}
      accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
      {pixelRuns(rows).map((run) => (
        <Rect
          key={`${run.x}-${run.y}`}
          x={run.x}
          y={run.y}
          width={run.width}
          height={1}
          fill={palette[run.key]}
        />
      ))}
    </Svg>
  );
}

function resolve(palette: Readonly<Record<string, PixelColor>>): Record<string, string> {
  return Object.fromEntries(Object.entries(palette).map(([key, name]) => [key, pixelColors[name]]));
}

/** Tailles autorisées : multiples entiers de la grille de 12 pixels. */
export type GameIconSize = 12 | 24 | 36 | 48;

/**
 * Icône Pixel Art du jeu. Décorative par défaut ; donner `label` quand l'icône
 * porte seule une information (sinon le texte voisin la porte).
 */
export function GameIcon({
  name,
  size = 24,
  label,
}: {
  name: PixelIconName;
  size?: GameIconSize;
  label?: string;
}) {
  const icon = PIXEL_ICONS[name];
  return <PixelArt rows={icon.rows} palette={resolve(icon.palette)} size={size} label={label} />;
}

/** Silhouette d'une espèce pas encore illustrée, teintée par son type. */
export function Silhouette({ tint, size }: { tint: PixelColor; size: 64 | 128 | 192 }) {
  return (
    <PixelArt
      rows={SILHOUETTE_ROWS}
      palette={{ k: pixelColors.night950, x: pixelColors[tint] }}
      size={size}
    />
  );
}
