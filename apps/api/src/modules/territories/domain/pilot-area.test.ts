import { describe, expect, it } from 'vitest';
import { cellOf } from './cells.js';
import { boxMeetsPilotArea, inPilotArea, type PilotArea, withinPilotArea } from './pilot-area.js';

// Rouen et ses campus (stratégie § 3).
const rouen: PilotArea = { minLat: 49.33, minLon: 0.95, maxLat: 49.52, maxLon: 1.25 };
const quais = cellOf({ lat: 49.4404, lon: 1.0939 });
const paris = cellOf({ lat: 48.8566, lon: 2.3522 });

describe('inPilotArea', () => {
  it('garde une cellule de la ville pilote et écarte les autres', () => {
    expect(inPilotArea(quais, rouen)).toBe(true);
    expect(inPilotArea(paris, rouen)).toBe(false);
  });

  it('garde tout sans zone pilote', () => {
    expect(inPilotArea(paris, null)).toBe(true);
  });
});

describe('withinPilotArea', () => {
  it('filtre les cellules dans leur ordre', () => {
    expect(withinPilotArea([paris, quais, paris], rouen)).toEqual([quais]);
    expect(withinPilotArea([paris, quais], null)).toEqual([paris, quais]);
  });
});

describe('boxMeetsPilotArea', () => {
  it('reconnaît une carte qui chevauche la zone pilote', () => {
    expect(boxMeetsPilotArea({ minLat: 49.5, minLon: 1.2, maxLat: 49.6, maxLon: 1.3 }, rouen)).toBe(
      true,
    );
  });

  it('écarte une carte loin de la zone pilote', () => {
    expect(boxMeetsPilotArea({ minLat: 48.8, minLon: 2.3, maxLat: 48.9, maxLon: 2.4 }, rouen)).toBe(
      false,
    );
  });

  it('accepte toute carte sans zone pilote', () => {
    expect(boxMeetsPilotArea({ minLat: 48.8, minLon: 2.3, maxLat: 48.9, maxLon: 2.4 }, null)).toBe(
      true,
    );
  });
});
