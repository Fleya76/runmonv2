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
  for (const scheme of ['light', 'dark', 'game'] as const) {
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

  describe('palette Pixel Art', () => {
    const p = tokens.pixel;

    it('écrit en encre sombre sur les couleurs vives (boutons, étiquettes)', () => {
      for (const bg of [p.ember, p.gold, p.leaf, p.ruby, p.sky, p.violet, p.stone]) {
        expect(contrast(p.night950, bg), bg).toBeGreaterThanOrEqual(4.5);
      }
    });

    it('garde le texte lisible sur les fonds et le parchemin', () => {
      for (const bg of [p.night900, p.night800, p.night700]) {
        expect(contrast(p.paper, bg), bg).toBeGreaterThanOrEqual(7);
        expect(contrast(p.night400, bg), bg).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(p.ink, p.paper)).toBeGreaterThanOrEqual(7);
      expect(contrast(p.ink, p.paperShade)).toBeGreaterThanOrEqual(4.5);
    });

    it('distingue vos zones, les alliées et les rivales sur la carte sombre', () => {
      for (const zone of [p.sky, p.leaf, p.ruby]) {
        expect(contrast(zone, p.night800), zone).toBeGreaterThanOrEqual(3);
      }
    });

    it('a les mêmes noms sémantiques dans chaque thème', () => {
      expect(Object.keys(tokens.color.game).sort()).toEqual(Object.keys(tokens.color.light).sort());
    });
  });

  it('produit le thème Tailwind v4 du web', () => {
    const css = toTailwindCss();
    expect(css).toContain('--primary-foreground: #ffffff;');
    expect(css).toContain('--color-primary-foreground: var(--primary-foreground);');
    expect(css).toContain('--radius-lg: 0.625rem;');
    expect(css).toContain('--text-2xl: 1.75rem;');
    expect(css).toContain('@media (prefers-color-scheme: dark)');
  });

  it('expose au web la palette Pixel Art et le thème game, aux noms du mobile', () => {
    const css = toTailwindCss();
    expect(css).toContain('--color-night-950: #0d0e1f;');
    expect(css).toContain('--color-ember-light: #ffb26b;');
    expect(css).toMatch(/\[data-theme='game'\] \{[^}]*--background: #16182f;/);
  });

  it('produit les variables NativeWind en canaux RGB', () => {
    expect(toNativeWindVars('light')['--primary']).toBe('47 91 211');
    expect(Object.keys(toNativeWindVars('dark'))).toContain('--muted-foreground');
  });
});
