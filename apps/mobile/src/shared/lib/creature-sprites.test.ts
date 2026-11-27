import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { findSpecies, STARTER_IDS } from '@runmon/game-core';
import { describe, expect, it, vi } from 'vitest';

// Hors Metro, un `.png` importé n'est qu'un chemin : on le remplace par son nom.
vi.mock('./creature-sprites.generated', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const base = path.join(import.meta.dirname, '../../../assets/creatures');
  const map = (folder: string) =>
    Object.fromEntries(
      fs
        .readdirSync(path.join(base, folder))
        .filter((file) => /^[a-z0-9-]+\.png$/.test(file))
        .map((file) => [file.slice(0, -4), `${folder}/${file}`]),
    );
  return { GENERATED_CREATURE_SPRITES: { 64: map(''), 128: map('md'), 192: map('lg') } };
});

const { CREATURE_SPRITE_IDS, creatureSprite } = await import('./creature-sprites');

const spriteDir = join(import.meta.dirname, '../../../assets/creatures');
const sourceDir = join(import.meta.dirname, '../../../../../assets/creatures');

const basesIn = (dir: string) =>
  readdirSync(dir)
    .filter((file) => /^[a-z0-9-]+\.png$/.test(file))
    .map((file) => file.slice(0, -4))
    .sort();

describe('creature sprites', () => {
  it('only registers known species', () => {
    for (const id of CREATURE_SPRITE_IDS) expect(findSpecies(id), id).toBeDefined();
  });

  it('illustrates every starter', () => {
    for (const id of STARTER_IDS) expect(creatureSprite(id), id).toBeDefined();
  });

  it('exports every source sprite in each size and density', () => {
    const sources = basesIn(sourceDir);
    for (const folder of ['', 'md', 'lg']) {
      const dir = join(spriteDir, folder);
      const files = readdirSync(dir);
      expect(basesIn(dir), folder || 'racine').toEqual(sources);
      for (const id of sources) {
        expect(files).toContain(`${id}@2x.png`);
        expect(files).toContain(`${id}@3x.png`);
      }
    }
  });

  it('serves the size asked for', () => {
    expect(creatureSprite('flamorce', 128)).toBe('md/flamorce.png');
    expect(creatureSprite('flamorce', 192)).toBe('lg/flamorce.png');
  });

  it('falls back for species without a sprite', () => {
    expect(creatureSprite('saumonarque')).toBeUndefined();
    expect(creatureSprite('toString')).toBeUndefined();
  });
});
