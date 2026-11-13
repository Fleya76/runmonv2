import { describe, expect, it } from 'vitest';
import { decidePatch, type ProjectState } from './project.js';

const active: ProjectState = { name: 'Site', description: 'Vitrine', status: 'active' };
const archived: ProjectState = { ...active, status: 'archived' };

describe('decidePatch', () => {
  describe('projet actif', () => {
    it('applique les champs modifiés', () => {
      expect(decidePatch(active, { name: 'Nouveau', description: 'Autre' })).toEqual({
        ok: true,
        changes: { name: 'Nouveau', description: 'Autre' },
      });
    });

    it('permet d’archiver', () => {
      expect(decidePatch(active, { status: 'archived' })).toEqual({
        ok: true,
        changes: { status: 'archived' },
      });
    });

    it('ignore les valeurs identiques à l’existant', () => {
      expect(decidePatch(active, { name: 'Site', status: 'active' })).toEqual({
        ok: true,
        changes: {},
      });
    });
  });

  describe('projet archivé', () => {
    it('refuse la modification du contenu', () => {
      expect(decidePatch(archived, { name: 'Nouveau' })).toEqual({
        ok: false,
        violation: 'ARCHIVED',
      });
      expect(decidePatch(archived, { description: '' })).toEqual({
        ok: false,
        violation: 'ARCHIVED',
      });
    });

    it('refuse aussi si le statut archivé est répété explicitement', () => {
      expect(decidePatch(archived, { name: 'Nouveau', status: 'archived' })).toMatchObject({
        ok: false,
      });
    });

    it('permet de désarchiver, avec ou sans renommage', () => {
      expect(decidePatch(archived, { status: 'active' })).toEqual({
        ok: true,
        changes: { status: 'active' },
      });
      expect(decidePatch(archived, { status: 'active', name: 'Relancé' })).toEqual({
        ok: true,
        changes: { status: 'active', name: 'Relancé' },
      });
    });
  });
});
