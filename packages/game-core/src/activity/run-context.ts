import { type ElementType } from '../elements.js';
import { RULES } from '../rules.js';

export type ActivityKind = 'run' | 'walk';

export type WeatherCondition = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';

export interface Weather {
  condition: WeatherCondition;
  temperatureC: number;
  windKmh: number;
}

/**
 * Milieux détectables autour d'un tracé. Les détecter demande un service
 * cartographique : tant qu'il n'est pas branché, la liste est vide et seules
 * les créatures qui n'exigent pas de milieu peuvent apparaître.
 */
export const TERRAIN_TAGS = [
  'forest',
  'conifer',
  'park',
  'trail',
  'pond',
  'lake',
  'river',
  'sea',
  'sand',
  'garrigue',
  'dirt',
  'bocage',
  'urban',
  'periurban',
  'rural',
] as const;

export type TerrainTag = (typeof TERRAIN_TAGS)[number];

export const TERRAIN_LABELS: Record<TerrainTag, string> = {
  forest: 'Forêt',
  conifer: 'Conifères',
  park: 'Parc',
  trail: 'Sentier',
  pond: 'Étang',
  lake: 'Lac',
  river: 'Rivière',
  sea: 'Bord de mer',
  sand: 'Sable',
  garrigue: 'Garrigue',
  dirt: 'Chemin de terre',
  bocage: 'Bocage',
  urban: 'Ville',
  periurban: 'Périurbain',
  rural: 'Campagne',
};

/** Tout ce que les règles de jeu savent d'une sortie, une fois validée par le serveur. */
export interface RunContext {
  kind: ActivityKind;
  /** Distance validée (segments rejetés exclus). */
  distanceM: number;
  durationS: number;
  elevationGainM: number;
  /** Heure locale de départ (0–23). */
  localHour: number;
  weather: Weather | null;
  terrain: readonly TerrainTag[];
  /** Nombre de coureurs, soi compris (1 = seul). */
  groupSize: number;
  /** Arrivée loin du départ (sortie « en ligne »). */
  isLinear: boolean;
  /** Plus rapide que l'allure moyenne habituelle du joueur. */
  fasterThanUsual: boolean;
}

export function isNight(localHour: number): boolean {
  const { nightStartHour, nightEndHour } = RULES.categories;
  return localHour >= nightStartHour || localHour < nightEndHour;
}

export function isRough(distanceM: number, elevationGainM: number): boolean {
  const { roughMinElevationGainM, roughMinElevationPerKm } = RULES.categories;
  if (elevationGainM >= roughMinElevationGainM) return true;
  const km = distanceM / 1000;
  return km >= 1 && elevationGainM / km >= roughMinElevationPerKm;
}

/**
 * Types « activés » par une sortie : ils déterminent quelles créatures peuvent
 * apparaître. Le type Normal ne s'applique que si aucun autre ne s'applique.
 */
export function runCategories(context: RunContext): ElementType[] {
  const c = RULES.categories;
  const categories: ElementType[] = [];
  const weather = context.weather;

  if (weather && (weather.condition === 'rain' || weather.condition === 'storm')) {
    categories.push('water');
  }
  if (weather && weather.temperatureC >= c.heatMinTemperatureC) categories.push('fire');
  if (context.terrain.includes('trail') || context.terrain.includes('forest')) {
    categories.push('plant');
  }
  if (weather?.condition === 'storm') categories.push('electric');
  if (isRough(context.distanceM, context.elevationGainM)) categories.push('earth');
  if (weather && weather.windKmh >= c.windMinKmh) categories.push('wind');
  if (isNight(context.localHour)) categories.push('dark');
  if (context.distanceM > c.enduranceMinDistanceM) categories.push('endurance');
  if (context.groupSize >= 2) categories.push('social');

  return categories.length > 0 ? categories : ['normal'];
}

/**
 * Compteurs cumulés d'une créature depuis sa capture, quand elle est active.
 * Ils servent aux conditions d'évolution (et, plus tard, à l'apprentissage des capacités).
 */
export interface RunMetrics {
  runs: number;
  distanceM: number;
  rainDistanceM: number;
  heatDistanceM: number;
  trailDistanceM: number;
  elevationGainM: number;
  stormRuns: number;
  windyRuns: number;
  nightRuns: number;
  longRuns: number;
  groupRuns: number;
}

export const EMPTY_RUN_METRICS: RunMetrics = {
  runs: 0,
  distanceM: 0,
  rainDistanceM: 0,
  heatDistanceM: 0,
  trailDistanceM: 0,
  elevationGainM: 0,
  stormRuns: 0,
  windyRuns: 0,
  nightRuns: 0,
  longRuns: 0,
  groupRuns: 0,
};

export function addRunToMetrics(metrics: RunMetrics, context: RunContext): RunMetrics {
  const categories = runCategories(context);
  const has = (type: ElementType) => categories.includes(type);
  const distance = Math.round(context.distanceM);
  return {
    runs: metrics.runs + 1,
    distanceM: metrics.distanceM + distance,
    rainDistanceM: metrics.rainDistanceM + (has('water') ? distance : 0),
    heatDistanceM: metrics.heatDistanceM + (has('fire') ? distance : 0),
    trailDistanceM: metrics.trailDistanceM + (has('plant') ? distance : 0),
    elevationGainM: metrics.elevationGainM + Math.round(context.elevationGainM),
    stormRuns: metrics.stormRuns + (has('electric') ? 1 : 0),
    windyRuns: metrics.windyRuns + (has('wind') ? 1 : 0),
    nightRuns: metrics.nightRuns + (has('dark') ? 1 : 0),
    longRuns: metrics.longRuns + (has('endurance') ? 1 : 0),
    groupRuns: metrics.groupRuns + (has('social') ? 1 : 0),
  };
}
