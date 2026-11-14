import { describe, expect, it } from 'vitest';
import { parseGpx, thinTrack } from './gpx.js';

const gpx = `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Montre">
  <metadata><time>2026-11-14T07:00:00Z</time></metadata>
  <wpt lat="48.9" lon="2.4"><name>Départ</name></wpt>
  <trk><name>Footing</name><trkseg>
    <trkpt lat="48.8300" lon="2.3000"><ele>41.5</ele><time>2026-11-14T07:00:05Z</time></trkpt>
    <trkpt lon='2.3001' lat='48.8301'>
      <time>2026-11-14T07:00:00Z</time>
      <extensions><gpxtpx:hr>140</gpxtpx:hr></extensions>
    </trkpt>
    <trkpt lat="48.8302" lon="2.3002"><ele>42</ele></trkpt>
    <trkpt lat="123" lon="2.3"><time>2026-11-14T07:00:10Z</time></trkpt>
  </trkseg></trk>
</gpx>`;

describe('parseGpx', () => {
  it('lit les points de trace datés, dans l’ordre du temps', () => {
    const result = parseGpx(gpx);
    if (!result.ok) throw new Error(result.error);
    expect(result.points).toEqual([
      { lat: 48.8301, lon: 2.3001, t: Date.UTC(2026, 10, 14, 7, 0, 0), alt: null },
      { lat: 48.83, lon: 2.3, t: Date.UTC(2026, 10, 14, 7, 0, 5), alt: 41.5 },
    ]);
  });

  it('ignore les points sans date, hors du globe, et les points de passage', () => {
    const result = parseGpx(gpx);
    expect(result.ok && result.points).toHaveLength(2);
  });

  it('refuse un fichier sans trace ou sans horodatage', () => {
    expect(parseGpx('<gpx><wpt lat="1" lon="2"/></gpx>')).toEqual({
      ok: false,
      error: 'NO_TRACK_POINTS',
    });
    expect(parseGpx('<gpx><trk><trkseg><trkpt lat="1" lon="2"/></trkseg></trk></gpx>')).toEqual({
      ok: false,
      error: 'NO_TIMESTAMPS',
    });
    expect(parseGpx('pas du XML')).toEqual({ ok: false, error: 'NO_TRACK_POINTS' });
  });
});

describe('thinTrack', () => {
  it('garde le premier et le dernier point, et borne le nombre', () => {
    const points = Array.from({ length: 1_000 }, (_, index) => index);
    const thinned = thinTrack(points, 100);
    expect(thinned).toHaveLength(100);
    expect(thinned[0]).toBe(0);
    expect(thinned.at(-1)).toBe(999);
    expect(thinTrack([1, 2, 3], 100)).toEqual([1, 2, 3]);
  });
});
