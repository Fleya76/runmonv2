import { describe, expect, it } from 'vitest';
import { hasPixelFont } from './pixel-font';

describe('hasPixelFont', () => {
  it('reconnaît chaque famille pixel, où qu’elle soit dans la liste', () => {
    expect(hasPixelFont('font-pixel text-base')).toBe(true);
    expect(hasPixelFont('text-ink font-pixel-bold')).toBe(true);
    expect(hasPixelFont('a font-pixel-semibold b')).toBe(true);
    expect(hasPixelFont('font-micro text-xs uppercase')).toBe(true);
  });

  it('laisse le texte courant sans plafond', () => {
    expect(hasPixelFont('text-foreground text-base')).toBe(false);
    expect(hasPixelFont('font-medium text-sm')).toBe(false);
    expect(hasPixelFont('my-font-pixel')).toBe(false);
  });
});
