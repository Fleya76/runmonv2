import { describe, expect, it } from 'vitest';
import { safeRedirectPath } from './redirect-path';

describe('safeRedirectPath', () => {
  it('garde un chemin interne, requête comprise', () => {
    expect(safeRedirectPath('/projects/42')).toBe('/projects/42');
    expect(safeRedirectPath('/projects?status=archived')).toBe('/projects?status=archived');
  });

  it('refuse toute autre origine ou valeur douteuse', () => {
    for (const value of [
      undefined,
      ['/projects'],
      '',
      'projects',
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '/\t/evil.example',
      'javascript:alert(1)',
    ]) {
      expect(safeRedirectPath(value)).toBe('/');
    }
  });
});
