import { Injectable, Logger } from '@nestjs/common';
import type { Weather, WeatherCondition } from '@runmon/game-core';
import { z } from 'zod';

export interface WeatherLookup {
  weather: Weather;
  /** Décalage du fuseau local au point demandé (pour l'heure locale de la sortie). */
  utcOffsetSeconds: number;
}

/**
 * Météo au départ d'une sortie. Une panne ou une absence de données n'empêche
 * jamais d'enregistrer la sortie : on obtient `null`, et seuls les types qui
 * ne dépendent pas de la météo peuvent s'appliquer.
 */
export abstract class WeatherProvider {
  abstract lookup(lat: number, lon: number, atMs: number): Promise<WeatherLookup | null>;
}

/** Aucune météo (tests, ou fournisseur désactivé). */
export class NoWeatherProvider extends WeatherProvider {
  lookup(): Promise<WeatherLookup | null> {
    return Promise.resolve(null);
  }
}

const TIMEOUT_MS = 3_000;

/** Codes météo WMO utilisés par Open-Meteo. */
export function conditionFromWmoCode(code: number): WeatherCondition {
  if (code >= 95) return 'storm';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if (code === 45 || code === 48) return 'fog';
  if (code === 2 || code === 3) return 'cloudy';
  return 'clear';
}

/** Réponse Open-Meteo attendue (`timeformat=unixtime`) ; tout autre format est ignoré. */
const openMeteoSchema = z.object({
  utc_offset_seconds: z.number().default(0),
  hourly: z.object({
    time: z.array(z.number()).min(1),
    temperature_2m: z.array(z.number().nullable()),
    weather_code: z.array(z.number().nullable()),
    wind_speed_10m: z.array(z.number().nullable()),
  }),
});

/** Extrait l'heure la plus proche de `atMs` d'une réponse Open-Meteo. */
export function parseOpenMeteo(body: unknown, atMs: number): WeatherLookup | null {
  const parsed = openMeteoSchema.safeParse(body);
  if (!parsed.success) return null;
  const { hourly, utc_offset_seconds: utcOffsetSeconds } = parsed.data;
  const distance = (i: number) => Math.abs((hourly.time[i] ?? 0) * 1000 - atMs);

  let best = 0;
  for (let i = 1; i < hourly.time.length; i += 1) if (distance(i) < distance(best)) best = i;
  // Une heure trop éloignée de la sortie ne la décrit pas.
  if (distance(best) > 90 * 60_000) return null;
  const temperature = hourly.temperature_2m[best];
  const code = hourly.weather_code[best];
  const wind = hourly.wind_speed_10m[best];
  if (temperature == null || code == null || wind == null) return null;

  return {
    weather: { condition: conditionFromWmoCode(code), temperatureC: temperature, windKmh: wind },
    utcOffsetSeconds,
  };
}

/**
 * Open-Meteo : gratuit, sans clé. Seule une position arrondie à ~1 km est
 * envoyée (le service n'a pas besoin du tracé ni de l'identité du joueur).
 */
@Injectable()
export class OpenMeteoWeatherProvider extends WeatherProvider {
  private readonly logger = new Logger(OpenMeteoWeatherProvider.name);

  async lookup(lat: number, lon: number, atMs: number): Promise<WeatherLookup | null> {
    const day = (offsetDays: number) =>
      new Date(atMs + offsetDays * 86_400_000).toISOString().slice(0, 10);
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({
      latitude: lat.toFixed(2),
      longitude: lon.toFixed(2),
      hourly: 'temperature_2m,weather_code,wind_speed_10m',
      timezone: 'auto',
      timeformat: 'unixtime',
      start_date: day(-1),
      end_date: day(1),
    }).toString();

    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!response.ok) {
        this.logger.warn(`Open-Meteo a répondu ${response.status}`);
        return null;
      }
      return parseOpenMeteo(await response.json(), atMs);
    } catch (error) {
      this.logger.warn(
        `Open-Meteo indisponible : ${error instanceof Error ? error.message : 'erreur'}`,
      );
      return null;
    }
  }
}
