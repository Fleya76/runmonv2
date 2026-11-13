import { describe, expect, it } from 'vitest';
import { toNativeWindVars, toTailwindCss, tokens } from './tokens.js';

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe('tokens', () => {
  for (const scheme of ['light', 'dark'] as const) {
    const c = tokens.color[scheme];

    it(`respecte le contraste AA du texte en thème ${scheme}`, () => {
      for (const bg of [c.background, c.card, c.popover]) {
        for (const text of [c.foreground, c.mutedForeground, c.destructive, c.success]) {
          expect(contrast(text, bg)).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(contrast(c.cardForeground, c.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.popoverForeground, c.popover)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.primaryForeground, c.primary)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.secondaryForeground, c.secondary)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.mutedForeground, c.muted)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.accentForeground, c.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.destructiveForeground, c.destructive)).toBeGreaterThanOrEqual(4.5);
    });

    it(`rend champs et focus repérables (3:1) en thème ${scheme}`, () => {
      for (const bg of [c.background, c.card]) {
        expect(contrast(c.input, bg)).toBeGreaterThanOrEqual(3);
        expect(contrast(c.ring, bg)).toBeGreaterThanOrEqual(3);
      }
    });
  }

  it('produit le thème Tailwind v4 du web', () => {
    const css = toTailwindCss();
    expect(css).toContain('--primary-foreground: #ffffff;');
    expect(css).toContain('--color-primary-foreground: var(--primary-foreground);');
    expect(css).toContain('--radius-lg: 0.625rem;');
    expect(css).toContain('--text-2xl: 1.75rem;');
    expect(css).toContain('@media (prefers-color-scheme: dark)');
  });

  it('produit les variables NativeWind en canaux RGB', () => {
    expect(toNativeWindVars('light')['--primary']).toBe('47 91 211');
    expect(Object.keys(toNativeWindVars('dark'))).toContain('--muted-foreground');
  });
});
