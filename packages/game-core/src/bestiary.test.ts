import { describe, expect, it } from 'vitest';
import { bestiaryProgress, bestiaryStatus } from './bestiary.js';

describe('Bestiaire', () => {
  it('compte une créature possédée et ses formes précédentes comme capturées', () => {
    // Pyrandre est le stade 2 de la ligne de Flamorce.
    const progress = bestiaryProgress(['pyrandre'], []);
    expect(progress.caught).toEqual(['flamorce', 'pyrandre']);
    expect(progress.seen).toEqual(['flamorce', 'pyrandre']);
    expect(bestiaryStatus(progress, 'salamagma')).toBe('unknown');
  });

  it('compte une rencontre comme vue, sans la capturer', () => {
    const progress = bestiaryProgress(['aquajet'], ['tritonnet', 'tritonnet']);
    expect(progress.caught).toEqual(['aquajet']);
    expect(progress.seen).toEqual(['aquajet', 'tritonnet']);
    expect(bestiaryStatus(progress, 'tritonnet')).toBe('seen');
    expect(bestiaryStatus(progress, 'aquajet')).toBe('caught');
  });

  it('suit l’ordre du catalogue et ignore les espèces inconnues', () => {
    const progress = bestiaryProgress(['tritonnet', 'inconnue', 'flamorce'], ['espece-future']);
    expect(progress.caught).toEqual(['flamorce', 'tritonnet']);
    expect(progress.seen).toEqual(['flamorce', 'tritonnet']);
  });

  it('est vide pour un joueur sans créature ni rencontre', () => {
    expect(bestiaryProgress([], [])).toEqual({ seen: [], caught: [] });
  });
});
