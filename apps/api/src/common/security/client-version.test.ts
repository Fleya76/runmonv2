import { describe, expect, it } from 'vitest';
import { isOlderThan } from './client-version.js';

describe('isOlderThan', () => {
  it('compare composante par composante, numériquement', () => {
    expect(isOlderThan('1.2.3', '1.2.4')).toBe(true);
    expect(isOlderThan('1.9.0', '1.10.0')).toBe(true);
    expect(isOlderThan('0.99.99', '1.0.0')).toBe(true);
  });

  it('accepte une version égale ou plus récente', () => {
    expect(isOlderThan('1.2.3', '1.2.3')).toBe(false);
    expect(isOlderThan('1.10.0', '1.9.9')).toBe(false);
    expect(isOlderThan('2.0.0', '1.99.99')).toBe(false);
  });

  it('ne bloque jamais sur une version illisible', () => {
    expect(isOlderThan('inconnue', '1.0.0')).toBe(false);
    expect(isOlderThan('1.0', '1.0.0')).toBe(false);
    expect(isOlderThan('1.0.0-beta', '2.0.0')).toBe(false);
  });
});
