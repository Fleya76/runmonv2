import { tokens } from '@runmon/ui';
import { describe, expect, it } from 'vitest';
import { PIXEL_ICONS, pixelRuns, SILHOUETTE_ROWS } from './pixel-art';

describe('pixel art', () => {
  it('draws every icon on a square 12 × 12 grid with known colors', () => {
    for (const [name, icon] of Object.entries(PIXEL_ICONS)) {
      expect(icon.rows, name).toHaveLength(12);
      for (const row of icon.rows) expect(row, name).toHaveLength(12);
      const used = new Set(icon.rows.join('').replace(/\./g, ''));
      for (const key of used) {
        const color = (icon.palette as Record<string, keyof typeof tokens.pixel>)[key];
        expect(color && tokens.pixel[color], `${name} : ${key}`).toBeDefined();
      }
    }
  });

  it('draws the silhouette on a 16 × 16 grid', () => {
    expect(SILHOUETTE_ROWS).toHaveLength(16);
    for (const row of SILHOUETTE_ROWS) expect(row).toHaveLength(16);
  });

  it('merges neighbouring pixels of one color', () => {
    expect(pixelRuns(['.kkx', 'xx..'])).toEqual([
      { x: 1, y: 0, width: 2, key: 'k' },
      { x: 3, y: 0, width: 1, key: 'x' },
      { x: 0, y: 1, width: 2, key: 'x' },
    ]);
  });
});
