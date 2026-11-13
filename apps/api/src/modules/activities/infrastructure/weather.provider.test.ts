import { describe, expect, it } from 'vitest';
import { conditionFromWmoCode, parseOpenMeteo } from './weather.provider.js';

describe('conditionFromWmoCode', () => {
  it.each([
    [0, 'clear'],
    [3, 'cloudy'],
    [45, 'fog'],
    [53, 'rain'],
    [63, 'rain'],
    [81, 'rain'],
    [73, 'snow'],
    [95, 'storm'],
    [99, 'storm'],
  ] as const)('code %i → %s', (code, condition) => {
    expect(conditionFromWmoCode(code)).toBe(condition);
  });
});

describe('parseOpenMeteo', () => {
  const at = Date.UTC(2026, 10, 13, 18, 20);
  const hour = (h: number) => Date.UTC(2026, 10, 13, h) / 1000;
  const body = {
    utc_offset_seconds: 3600,
    hourly: {
      time: [hour(17), hour(18), hour(19)],
      temperature_2m: [12, 11.5, 10],
      weather_code: [3, 61, 95],
      wind_speed_10m: [10, 32, 50],
    },
  };

  it('prend l’heure la plus proche du départ', () => {
    expect(parseOpenMeteo(body, at)).toEqual({
      weather: { condition: 'rain', temperatureC: 11.5, windKmh: 32 },
      utcOffsetSeconds: 3600,
    });
  });

  it('renvoie null pour une réponse inattendue ou trop éloignée', () => {
    expect(parseOpenMeteo({ error: true }, at)).toBeNull();
    expect(parseOpenMeteo(body, Date.UTC(2026, 10, 14, 6))).toBeNull();
  });
});
