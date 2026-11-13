import { describe, expect, it } from 'vitest';
import { assertNever } from './assert-never.js';

describe('assertNever', () => {
  it('lève une erreur explicite si un cas imprévu arrive à l’exécution', () => {
    expect(() => assertNever('inattendu' as never)).toThrow('Cas non géré : "inattendu"');
  });
});
