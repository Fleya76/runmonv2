// Fabriques partagées par les tests du paquet (exclues du build).
import { type RunContext } from './activity/run-context.js';
import { type TrackPoint } from './activity/track.js';
import { startBattle } from './battle/engine.js';
import { BASE_MOVE_ID } from './battle/moves.js';
import { type BattleCreatureInput, type BattleState } from './battle/state.js';
import { RULES_VERSION } from './rules.js';

export function runContext(overrides: Partial<RunContext> = {}): RunContext {
  return {
    kind: 'run',
    distanceM: 8_000,
    durationS: 8 * 360,
    elevationGainM: 40,
    localHour: 10,
    weather: { condition: 'cloudy', temperatureC: 15, windKmh: 10 },
    terrain: [],
    groupSize: 1,
    isLinear: false,
    fasterThanUsual: false,
    ...overrides,
  };
}

/**
 * Tracé en ligne droite vers le nord, un point par `stepS` secondes, à
 * `speedKmh`. Un degré de latitude vaut environ 111,2 km.
 */
export function straightTrack(options: {
  points: number;
  speedKmh: number;
  stepS?: number;
  start?: number;
  alt?: (index: number) => number;
}): TrackPoint[] {
  const stepS = options.stepS ?? 5;
  const metersPerStep = (options.speedKmh / 3.6) * stepS;
  const degPerMeter = 1 / 111_195;
  const start = options.start ?? Date.UTC(2026, 10, 13, 8, 0, 0);
  return Array.from({ length: options.points }, (_, i) => ({
    lat: 48.85 + i * metersPerStep * degPerMeter,
    lon: 2.35,
    t: start + i * stepS * 1000,
    alt: options.alt ? options.alt(i) : null,
  }));
}

/**
 * Créature de combat aux stats choisies (toutes à 100 par défaut). L'espèce ne
 * fixe que le type et le Souffle max ; les capacités sont celles demandées.
 */
export function fighter(
  speciesId: string,
  overrides: Partial<Omit<BattleCreatureInput, 'speciesId'>> = {},
): BattleCreatureInput {
  return {
    id: `${speciesId}-${overrides.level ?? 1}`,
    speciesId,
    level: 1,
    stats: { hp: 100, atk: 100, spd: 100, def: 100 },
    moves: [BASE_MOVE_ID],
    ...overrides,
  };
}

/** Combat 1 contre 1 (ou équipes données) avec la version de règles courante. */
export function battle(
  a: BattleCreatureInput | BattleCreatureInput[],
  b: BattleCreatureInput | BattleCreatureInput[],
  seed = 1,
): BattleState {
  const team = (input: BattleCreatureInput | BattleCreatureInput[]) => ({
    creatures: Array.isArray(input) ? input : [input],
  });
  return startBattle({ a: team(a), b: team(b) }, seed, RULES_VERSION);
}
