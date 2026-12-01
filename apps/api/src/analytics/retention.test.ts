import { describe, expect, it } from 'vitest';
import { formatCohorts, retentionCohorts } from './retention.js';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe('retentionCohorts', () => {
  it('compte les retours exacts à J+1, J+7 et J+30, par semaine de premier jour', () => {
    const rows = retentionCohorts(
      [
        // Lundi 2 novembre 2026 : revient J+1 et J+7.
        {
          firstDay: day('2026-11-02'),
          activeDays: [day('2026-11-02'), day('2026-11-03'), day('2026-11-09')],
        },
        // Mercredi de la même semaine : ne revient jamais.
        { firstDay: day('2026-11-04'), activeDays: [day('2026-11-04')] },
      ],
      day('2026-11-27'),
    );
    expect(rows).toEqual([
      { week: '2026-11-02', players: 2, retention: { 1: 0.5, 7: 0.5, 30: null } },
    ]);
  });

  it('ignore les joueurs dont le jour J+n n’est pas encore passé', () => {
    const rows = retentionCohorts(
      [
        { firstDay: day('2026-11-23'), activeDays: [day('2026-11-24')] },
        { firstDay: day('2026-11-26'), activeDays: [] },
      ],
      day('2026-11-27'),
    );
    // Le joueur du 26 n'a pas encore eu son J+1 : il ne fait pas baisser la part.
    expect(rows).toEqual([
      { week: '2026-11-23', players: 2, retention: { 1: 1, 7: null, 30: null } },
    ]);
  });

  it('se lit dans un terminal', () => {
    const text = formatCohorts([
      { week: '2026-11-02', players: 2, retention: { 1: 0.5, 7: 0.25, 30: null } },
    ]);
    expect(text).toContain('2026-11-02');
    expect(text).toContain('50.0 %');
  });
});
