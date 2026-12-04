import {
  AI_PROFILE_LABELS,
  type AiProfile,
  ELEMENT_LABELS,
  type ElementType,
  findMove,
  LEAGUE_DIVISIONS,
  type LeagueDivision,
  MISSIONS,
  RARITY_LABELS,
  type Rarity,
  type Role,
  ROLE_LABELS,
  SPECIALTY_LABELS,
  type Specialty,
  STAT_LABELS,
  type StatKey,
  STATUS_RULES,
  type StatusKind,
  TERRAIN_LABELS,
  type TerrainTag,
  WEEKLY_MISSIONS,
} from '@runmon/game-core';
import { getLocale, type Locale } from './locale';
import { formatNumber } from '../lib/format';

/**
 * Vocabulaire du jeu (types, stats, rôles, capacités, missions…). Les règles et
 * leurs libellés français vivent dans `@runmon/game-core`, partagé avec le web et
 * l'API : le français les reprend tels quels, l'anglais et l'espagnol les
 * traduisent par identifiant.
 */
type Labels<K extends string, V = string> = Record<K, V>;

interface Vocabulary {
  elements: Labels<ElementType>;
  rarities: Labels<Rarity>;
  stats: Labels<StatKey, { short: string; name: string; fedBy: string }>;
  roles: Labels<Role, { name: string; passive: string }>;
  specialties: Labels<Specialty, { name: string; earnedBy: string }>;
  terrains: Labels<TerrainTag>;
  aiProfiles: Labels<AiProfile, { name: string; description: string }>;
  statuses: Labels<StatusKind>;
  divisions: Labels<LeagueDivision['id']>;
}

const statuses = Object.fromEntries(
  Object.entries(STATUS_RULES).map(([kind, rule]) => [kind, rule.label]),
) as Labels<StatusKind>;

const divisions = Object.fromEntries(
  LEAGUE_DIVISIONS.map((division) => [division.id, division.name]),
) as Labels<LeagueDivision['id']>;

const VOCABULARY: Record<Locale, Vocabulary> = {
  fr: {
    elements: ELEMENT_LABELS,
    rarities: RARITY_LABELS,
    stats: STAT_LABELS,
    roles: ROLE_LABELS,
    specialties: SPECIALTY_LABELS,
    terrains: TERRAIN_LABELS,
    aiProfiles: AI_PROFILE_LABELS,
    statuses,
    divisions,
  },
  en: {
    elements: {
      water: 'Water',
      fire: 'Fire',
      plant: 'Plant',
      electric: 'Electric',
      earth: 'Earth',
      wind: 'Wind',
      dark: 'Dark',
      endurance: 'Endurance',
      social: 'Social',
      normal: 'Normal',
    },
    rarities: { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' },
    stats: {
      hp: { short: 'HP', name: 'Endurance', fedBy: 'Total distance, runs over 15 km' },
      atk: { short: 'ATK', name: 'Strength', fedBy: 'Elevation gain' },
      spd: { short: 'SPD', name: 'Speed', fedBy: 'Pace, intervals' },
      def: { short: 'DEF', name: 'Consistency', fedBy: 'Number of runs per week' },
    },
    roles: {
      striker: { name: 'Striker', passive: 'Deals 10% more damage while its HP is above half.' },
      bulwark: { name: 'Bulwark', passive: 'Takes 10% less damage once its HP drops below half.' },
      scout: { name: 'Scout', passive: 'Deals 15% more damage on the turn it enters the fight.' },
      guardian: {
        name: 'Guardian',
        passive: 'Takes 15% less damage on the turn it enters the fight.',
      },
    },
    specialties: {
      endurance: { name: 'Endurance', earnedBy: 'long distances' },
      climber: { name: 'Climber', earnedBy: 'elevation gain' },
      sprinter: { name: 'Sprinter', earnedBy: 'fast paces' },
      steady: { name: 'Steady', earnedBy: 'running regularly' },
    },
    terrains: {
      forest: 'Forest',
      conifer: 'Conifers',
      park: 'Park',
      trail: 'Trail',
      pond: 'Pond',
      lake: 'Lake',
      river: 'River',
      sea: 'Seaside',
      sand: 'Sand',
      garrigue: 'Scrubland',
      dirt: 'Dirt track',
      bocage: 'Hedgerows',
      urban: 'City',
      periurban: 'Suburbs',
      rural: 'Countryside',
    },
    aiProfiles: {
      aggressive: { name: 'Aggressive', description: 'Uses the strongest move available.' },
      attrition: {
        name: 'Attrition',
        description: 'Statuses and healing first, attacks once the opponent is weakened.',
      },
      counter: {
        name: 'Counter',
        description: 'Switches to the creature favoured by the type chart, then attacks.',
      },
    },
    statuses: { burn: 'Burn', winded: 'Winded', cramp: 'Cramp', soaked: 'Soaked' },
    divisions: {
      bronze: 'Bronze',
      silver: 'Silver',
      gold: 'Gold',
      platinum: 'Platinum',
      master: 'Master',
    },
  },
  es: {
    elements: {
      water: 'Agua',
      fire: 'Fuego',
      plant: 'Planta',
      electric: 'Eléctrico',
      earth: 'Tierra',
      wind: 'Viento',
      dark: 'Tinieblas',
      endurance: 'Resistencia',
      social: 'Social',
      normal: 'Normal',
    },
    rarities: { common: 'Común', rare: 'Rara', epic: 'Épica', legendary: 'Legendaria' },
    stats: {
      hp: { short: 'PS', name: 'Resistencia', fedBy: 'Distancia total, salidas de más de 15 km' },
      atk: { short: 'ATQ', name: 'Fuerza', fedBy: 'Desnivel positivo' },
      spd: { short: 'VEL', name: 'Velocidad', fedBy: 'Ritmo, series' },
      def: { short: 'DEF', name: 'Regularidad', fedBy: 'Número de salidas por semana' },
    },
    roles: {
      striker: {
        name: 'Atacante',
        passive: 'Inflige un 10 % más de daño mientras sus PS superen la mitad.',
      },
      bulwark: {
        name: 'Muralla',
        passive: 'Recibe un 10 % menos de daño cuando sus PS bajan de la mitad.',
      },
      scout: {
        name: 'Explorador',
        passive: 'Inflige un 15 % más de daño el turno en que entra en combate.',
      },
      guardian: {
        name: 'Guardián',
        passive: 'Recibe un 15 % menos de daño el turno en que entra en combate.',
      },
    },
    specialties: {
      endurance: { name: 'Fondista', earnedBy: 'las distancias largas' },
      climber: { name: 'Escalador', earnedBy: 'el desnivel' },
      sprinter: { name: 'Velocista', earnedBy: 'los ritmos rápidos' },
      steady: { name: 'Constante', earnedBy: 'la regularidad de las salidas' },
    },
    terrains: {
      forest: 'Bosque',
      conifer: 'Coníferas',
      park: 'Parque',
      trail: 'Sendero',
      pond: 'Estanque',
      lake: 'Lago',
      river: 'Río',
      sea: 'Costa',
      sand: 'Arena',
      garrigue: 'Matorral',
      dirt: 'Camino de tierra',
      bocage: 'Setos',
      urban: 'Ciudad',
      periurban: 'Periferia',
      rural: 'Campo',
    },
    aiProfiles: {
      aggressive: { name: 'Agresivo', description: 'Usa la habilidad más fuerte disponible.' },
      attrition: {
        name: 'Desgaste',
        description: 'Primero estados y curas; ataca cuando el rival está debilitado.',
      },
      counter: {
        name: 'Contratipo',
        description: 'Cambia a la criatura favorecida por la tabla de tipos y luego ataca.',
      },
    },
    statuses: { burn: 'Quemadura', winded: 'Sin aliento', cramp: 'Calambre', soaked: 'Empapado' },
    divisions: {
      bronze: 'Bronce',
      silver: 'Plata',
      gold: 'Oro',
      platinum: 'Platino',
      master: 'Maestro',
    },
  },
};

/** Vocabulaire du jeu dans la langue courante. */
export function gameVocabulary(locale: Locale = getLocale()): Vocabulary {
  return VOCABULARY[locale];
}

interface MoveText {
  name: string;
  description: string;
}

/** Capacités traduites, par identifiant (`MOVE_IDS` de game-core ; un test vérifie qu'aucune ne manque). */
export const MOVE_TEXTS: Record<Exclude<Locale, 'fr'>, Record<string, MoveText>> = {
  en: {
    elan: { name: 'Momentum', description: 'Basic attack, of the creature’s type. Free.' },
    averse: { name: 'Downpour', description: 'May soak the target (20%).' },
    hydratation: { name: 'Hydration', description: 'Restores 25% of HP.' },
    deferlante: {
      name: 'Breaker',
      description: 'May soak the target (30%) and lower its ATK by one stage (40%).',
    },
    braise: { name: 'Ember', description: 'May burn the target (15%).' },
    echauffement: { name: 'Warm-up', description: 'ATK +1 stage.' },
    fournaise: { name: 'Furnace', description: 'May burn the target (50%).' },
    ronces: { name: 'Brambles', description: 'May lower the target’s SPD by one stage (30%).' },
    photosynthese: {
      name: 'Photosynthesis',
      description: 'Restores 20% of HP, 35% in clear weather.',
    },
    'seve-vive': { name: 'Living Sap', description: 'Recovers 30% of the damage dealt.' },
    etincelle: { name: 'Spark', description: 'May give the target a Cramp (15%).' },
    survolte: { name: 'Supercharged', description: 'SPD +2 stages.' },
    foudre: { name: 'Lightning', description: 'May give the target a Cramp (30%).' },
    eboulis: { name: 'Rockslide', description: 'Powerful attack.' },
    ancrage: { name: 'Anchor', description: 'DEF +2 stages.' },
    seisme: { name: 'Earthquake', description: 'Target’s DEF −1 stage.' },
    rafale: { name: 'Gust', description: 'Strikes first.' },
    'vent-arriere': { name: 'Tailwind', description: 'SPD +1 stage for the whole team.' },
    tornade: { name: 'Tornado', description: 'Strikes first.' },
    ombre: { name: 'Shadow', description: 'Ignores 30% of the target’s DEF.' },
    'nuit-noire': { name: 'Pitch Dark', description: 'Evasion +15% for 3 turns.' },
    eclipse: { name: 'Eclipse', description: 'Ignores 10% of the target’s DEF.' },
    'longue-foulee': { name: 'Long Stride', description: '+50% damage after turn 5.' },
    'second-souffle': { name: 'Second Wind', description: 'Restores 30% of HP.' },
    'train-d-enfer': { name: 'Hellish Pace', description: 'May leave the target Winded (30%).' },
    relais: { name: 'Relay', description: 'Heals the next creature in the team by 10%.' },
    encouragement: { name: 'Cheer', description: 'ATK +1 stage for the whole team.' },
    echappee: { name: 'Breakaway', description: 'May give SPD +1 stage to the whole team (50%).' },
    charge: { name: 'Charge', description: 'Powerful attack.' },
    recuperation: { name: 'Recovery', description: '+2 Breath.' },
    'sprint-final': { name: 'Final Sprint', description: 'High critical-hit rate (25%).' },
  },
  es: {
    elan: { name: 'Impulso', description: 'Ataque básico, del tipo de la criatura. Gratis.' },
    averse: { name: 'Chaparrón', description: 'Puede empapar al objetivo (20 %).' },
    hydratation: { name: 'Hidratación', description: 'Recupera el 25 % de los PS.' },
    deferlante: {
      name: 'Rompiente',
      description: 'Puede empapar al objetivo (30 %) y bajar su ATQ un nivel (40 %).',
    },
    braise: { name: 'Brasa', description: 'Puede quemar al objetivo (15 %).' },
    echauffement: { name: 'Calentamiento', description: 'ATQ +1 nivel.' },
    fournaise: { name: 'Horno', description: 'Puede quemar al objetivo (50 %).' },
    ronces: {
      name: 'Zarzas',
      description: 'Puede bajar la VEL del objetivo un nivel (30 %).',
    },
    photosynthese: {
      name: 'Fotosíntesis',
      description: 'Recupera el 20 % de los PS, el 35 % con tiempo despejado.',
    },
    'seve-vive': { name: 'Savia viva', description: 'Recupera el 30 % del daño infligido.' },
    etincelle: { name: 'Chispa', description: 'Puede dar un Calambre al objetivo (15 %).' },
    survolte: { name: 'Sobrecarga', description: 'VEL +2 niveles.' },
    foudre: { name: 'Rayo', description: 'Puede dar un Calambre al objetivo (30 %).' },
    eboulis: { name: 'Derrumbe', description: 'Ataque potente.' },
    ancrage: { name: 'Anclaje', description: 'DEF +2 niveles.' },
    seisme: { name: 'Terremoto', description: 'DEF del objetivo −1 nivel.' },
    rafale: { name: 'Ráfaga', description: 'Golpea primero.' },
    'vent-arriere': { name: 'Viento a favor', description: 'VEL +1 nivel para todo el equipo.' },
    tornade: { name: 'Tornado', description: 'Golpea primero.' },
    ombre: { name: 'Sombra', description: 'Ignora el 30 % de la DEF del objetivo.' },
    'nuit-noire': { name: 'Noche cerrada', description: 'Evasión +15 % durante 3 turnos.' },
    eclipse: { name: 'Eclipse', description: 'Ignora el 10 % de la DEF del objetivo.' },
    'longue-foulee': { name: 'Zancada larga', description: '+50 % de daño a partir del turno 5.' },
    'second-souffle': { name: 'Segundo aliento', description: 'Recupera el 30 % de los PS.' },
    'train-d-enfer': {
      name: 'Ritmo infernal',
      description: 'Puede dejar Sin aliento al objetivo (30 %).',
    },
    relais: { name: 'Relevo', description: 'Cura un 10 % a la siguiente criatura del equipo.' },
    encouragement: { name: 'Ánimo', description: 'ATQ +1 nivel para todo el equipo.' },
    echappee: {
      name: 'Escapada',
      description: 'Puede dar VEL +1 nivel a todo el equipo (50 %).',
    },
    charge: { name: 'Carga', description: 'Ataque potente.' },
    recuperation: { name: 'Recuperación', description: '+2 de Aliento.' },
    'sprint-final': { name: 'Sprint final', description: 'Golpe crítico frecuente (25 %).' },
  },
};

/** Nom et description d'une capacité ; `null` si elle est inconnue. */
export function moveText(moveId: string, locale: Locale = getLocale()): MoveText | null {
  const move = findMove(moveId);
  if (!move) return null;
  if (locale === 'fr') return { name: move.name, description: move.description };
  return MOVE_TEXTS[locale][moveId] ?? { name: move.name, description: move.description };
}

/** Missions traduites, par identifiant (`MISSIONS` et `WEEKLY_MISSIONS` de game-core). */
export const MISSION_TITLES: Record<Exclude<Locale, 'fr'>, Record<string, string>> = {
  en: {
    'move-1k': 'Cover 1 km, walking or running',
    'move-3k': 'Cover 3 km',
    'move-5k': 'Cover 5 km',
    'duel-1': 'Play 1 league duel',
    'duel-3': 'Play 3 league duels',
    'duel-win-1': 'Win 1 league duel',
    'duel-win-2': 'Win 2 league duels',
    'battle-2': 'Finish 2 battles of any kind',
    'battle-win-1': 'Win 1 battle of any kind',
    'steps-5k': 'Take 5,000 steps outside your runs',
    'steps-10k': 'Take 10,000 steps outside your runs',
    'week-move-10k': 'Cover 10 km this week',
    'week-move-20k': 'Cover 20 km this week',
    'week-runs-3': 'Go on 3 runs this week',
    'week-duels-5': 'Win 5 league duels',
    'week-duels-10': 'Win 10 league duels',
    'week-battles-5': 'Win 5 battles of any kind',
    'week-battles-12': 'Win 12 battles of any kind',
  },
  es: {
    'move-1k': 'Recorre 1 km, andando o corriendo',
    'move-3k': 'Recorre 3 km',
    'move-5k': 'Recorre 5 km',
    'duel-1': 'Juega 1 duelo de liga',
    'duel-3': 'Juega 3 duelos de liga',
    'duel-win-1': 'Gana 1 duelo de liga',
    'duel-win-2': 'Gana 2 duelos de liga',
    'battle-2': 'Termina 2 combates, sean del tipo que sean',
    'battle-win-1': 'Gana 1 combate, sea del tipo que sea',
    'steps-5k': 'Da 5000 pasos fuera de tus salidas',
    'steps-10k': 'Da 10.000 pasos fuera de tus salidas',
    'week-move-10k': 'Recorre 10 km esta semana',
    'week-move-20k': 'Recorre 20 km esta semana',
    'week-runs-3': 'Haz 3 salidas esta semana',
    'week-duels-5': 'Gana 5 duelos de liga',
    'week-duels-10': 'Gana 10 duelos de liga',
    'week-battles-5': 'Gana 5 combates, sean del tipo que sean',
    'week-battles-12': 'Gana 12 combates, sean del tipo que sean',
  },
};

/** Identifiants connus de game-core, pour les tests de complétude. */
export const MISSION_IDS: readonly string[] = [...MISSIONS, ...WEEKLY_MISSIONS].map((m) => m.id);

/**
 * Titre d'une mission. L'API l'envoie en français : il est gardé tel quel en
 * français, et pour une mission ajoutée côté serveur que l'application ne connaît pas.
 */
export function missionTitle(missionId: string, serverTitle: string): string {
  const locale = getLocale();
  if (locale === 'fr') return serverTitle;
  return MISSION_TITLES[locale][missionId] ?? serverTitle;
}

/**
 * Condition de course (évolution, capacité de soutien) d'après son compteur et
 * son seuil. Le français garde la description de game-core ou de l'API.
 */
export function runConditionText(
  condition: { metric: string; min: number; description: string },
  locale: Locale = getLocale(),
): string {
  if (locale === 'fr') return condition.description;
  const text = RUN_CONDITIONS[locale][condition.metric];
  return text ? text(condition.min) : condition.description;
}

const km = (meters: number) => formatNumber(meters / 1000);

const RUN_CONDITIONS: Record<Exclude<Locale, 'fr'>, Record<string, (min: number) => string>> = {
  en: {
    rainDistanceM: (min) => `${km(min)} km in the rain`,
    heatDistanceM: (min) => (min < 1000 ? '1 run in high heat' : `${km(min)} km in high heat`),
    trailDistanceM: (min) => `${km(min)} km on trails or in forests`,
    stormRuns: (n) => (n === 1 ? '1 run in a thunderstorm' : `${n} runs in a thunderstorm`),
    elevationGainM: (min) => `${formatNumber(min)} m of elevation gain`,
    windyRuns: (n) => (n === 1 ? '1 run in strong wind' : `${n} runs in strong wind`),
    nightRuns: (n) => (n === 1 ? '1 night run' : `${n} night runs`),
    longRuns: (n) => (n === 1 ? '1 run over 15 km' : `${n} runs over 15 km`),
    groupRuns: (n) => (n === 1 ? '1 group run' : `${n} group runs`),
    runs: (n) => (n === 1 ? '1 run in total' : `${n} runs in total`),
  },
  es: {
    rainDistanceM: (min) => `${km(min)} km bajo la lluvia`,
    heatDistanceM: (min) =>
      min < 1000 ? '1 salida con mucho calor' : `${km(min)} km con mucho calor`,
    trailDistanceM: (min) => `${km(min)} km por senderos o bosques`,
    stormRuns: (n) => (n === 1 ? '1 salida con tormenta' : `${n} salidas con tormenta`),
    elevationGainM: (min) => `${formatNumber(min)} m de desnivel positivo`,
    windyRuns: (n) => (n === 1 ? '1 salida con viento fuerte' : `${n} salidas con viento fuerte`),
    nightRuns: (n) => (n === 1 ? '1 salida nocturna' : `${n} salidas nocturnas`),
    longRuns: (n) => (n === 1 ? '1 salida de más de 15 km' : `${n} salidas de más de 15 km`),
    groupRuns: (n) => (n === 1 ? '1 salida en grupo' : `${n} salidas en grupo`),
    runs: (n) => (n === 1 ? '1 salida en total' : `${n} salidas en total`),
  },
};
