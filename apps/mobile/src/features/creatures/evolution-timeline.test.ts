import { describe, expect, it } from 'vitest';
import { evolutionSteps, FLASH_FRAMES_MS, MORPH_FRAMES_MS } from './evolution-timeline';

describe('evolutionSteps', () => {
  it('reveals the new form at once when motion is reduced', () => {
    expect(evolutionSteps(true)).toEqual([
      { atMs: 0, stage: 'revealed', showNext: true, flashFull: false },
    ]);
  });

  it('alternates old form and silhouette, faster and faster, then flashes and reveals', () => {
    const steps = evolutionSteps(false);
    const morph = steps.filter((step) => step.stage === 'morph');
    expect(morph).toHaveLength(MORPH_FRAMES_MS.length);
    expect(morph[0]).toMatchObject({ atMs: 0, showNext: false });
    expect(morph[1]).toMatchObject({ showNext: true });
    for (let i = 1; i < MORPH_FRAMES_MS.length; i += 1) {
      expect(MORPH_FRAMES_MS[i]).toBeLessThanOrEqual(MORPH_FRAMES_MS[i - 1] ?? 0);
    }

    const flash = steps.filter((step) => step.stage === 'flash');
    expect(flash.map((step) => step.flashFull)).toEqual([true, false]);

    const last = steps.at(-1);
    const total = [...MORPH_FRAMES_MS, ...FLASH_FRAMES_MS].reduce((sum, ms) => sum + ms, 0);
    expect(last).toEqual({ atMs: total, stage: 'revealed', showNext: true, flashFull: false });
  });

  it('stays short enough to watch every time (DA § 5: about 3 s)', () => {
    const last = evolutionSteps(false).at(-1);
    expect(last?.atMs).toBeLessThan(2500);
  });
});
