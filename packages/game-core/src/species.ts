import { type RunMetrics, type TerrainTag } from './activity/run-context.js';
import { type ElementType } from './elements.js';
import { type StatKey, type Stats } from './stats.js';

export const RARITIES = ['common', 'rare', 'epic', 'legendary'] as const;
export type Rarity = (typeof RARITIES)[number];

export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'Commun',
  rare: 'Rare',
  epic: 'Épique',
  legendary: 'Légendaire',
};

/** Taux de drop relatifs (specs 3.3). Les légendaires ne tombent jamais au hasard. */
export const RARITY_DROP_WEIGHT: Record<Rarity, number> = {
  common: 1,
  rare: 0.6,
  epic: 0.35,
  legendary: 0,
};

/**
 * Total des stats de base par stade d'évolution. Le premier stade suit les
 * specs 3.3 (300 / 330 / 360 / 400). Les stades suivants sont un choix
 * d'équilibrage : une ligne commune évolue deux fois et rattrape presque une
 * épique au stade final, la rareté donne un meilleur départ, pas une domination.
 */
const STAGE_BASE_TOTALS: Record<Rarity, readonly number[]> = {
  common: [300, 345, 390],
  rare: [330, 390],
  epic: [360, 400],
  legendary: [400],
};

/** Part du total portée par la stat forte ; le reste est réparti à parts égales. */
const STRONG_STAT_SHARE = 0.31;

/** Niveaux d'évolution (Bestiaire) : 16 puis 36 pour les lignes à 3 stades, 30 sinon. */
const EVOLUTION_LEVELS: Record<Rarity, readonly number[]> = {
  common: [16, 36],
  rare: [30],
  epic: [30],
  legendary: [],
};

export type MetricKey = keyof RunMetrics;

export interface EvolutionCondition {
  metric: MetricKey;
  /** Valeur cumulée depuis la capture (mètres ou nombre de sorties selon la métrique). */
  min: number;
  description: string;
}

/**
 * Condition de course de chaque type pour évoluer (specs 3.4). La deuxième
 * évolution d'une ligne commune demande le double.
 */
const EVOLUTION_REQUIREMENTS: Record<
  ElementType,
  { metric: MetricKey; min: number; unit: 'km' | 'm' | 'sorties'; label: string }
> = {
  water: { metric: 'rainDistanceM', min: 10_000, unit: 'km', label: 'sous la pluie' },
  fire: { metric: 'heatDistanceM', min: 10_000, unit: 'km', label: 'par forte chaleur' },
  plant: { metric: 'trailDistanceM', min: 20_000, unit: 'km', label: 'en trail ou en forêt' },
  electric: { metric: 'stormRuns', min: 2, unit: 'sorties', label: 'sous l’orage' },
  earth: { metric: 'elevationGainM', min: 1_000, unit: 'm', label: 'de D+' },
  wind: { metric: 'windyRuns', min: 3, unit: 'sorties', label: 'par vent fort' },
  dark: { metric: 'nightRuns', min: 5, unit: 'sorties', label: 'de nuit' },
  endurance: { metric: 'longRuns', min: 3, unit: 'sorties', label: 'de plus de 15 km' },
  social: { metric: 'groupRuns', min: 3, unit: 'sorties', label: 'de groupe' },
  normal: { metric: 'runs', min: 10, unit: 'sorties', label: 'au total' },
};

function evolutionCondition(type: ElementType, step: number): EvolutionCondition {
  const req = EVOLUTION_REQUIREMENTS[type];
  const min = req.min * step;
  const amount =
    req.unit === 'km'
      ? `${min / 1000} km cumulés`
      : req.unit === 'm'
        ? `${min.toLocaleString('fr-FR')} m`
        : `${min} sorties`;
  return { metric: req.metric, min, description: `${amount} ${req.label}` };
}

/** Condition d'apparition d'une créature sauvage (colonne « Où la trouver » du Bestiaire). */
export interface SpawnCondition {
  /** Type que la sortie doit activer (voir `runCategories`). */
  category: ElementType;
  /** Au moins un de ces milieux autour du tracé. */
  terrainAnyOf?: readonly TerrainTag[];
  minDistanceM?: number;
  minElevationGainM?: number;
  minTemperatureC?: number;
  minGroupSize?: number;
  linear?: true;
  fasterThanUsual?: true;
}

export interface SpeciesDefinition {
  id: string;
  name: string;
  type: ElementType;
  rarity: Rarity;
  /** 1 pour la forme de base. */
  stage: number;
  /** Identifiant de la ligne évolutive (= id de la forme de base). */
  lineId: string;
  strongStat: StatKey;
  baseStats: Stats;
  /** Animal réel dont la ligne s'inspire. */
  animal: string;
  /** Où la trouver, en clair. */
  habitat: string;
  starter: boolean;
  evolvesTo: string | null;
  evolveLevel: number | null;
  evolveCondition: EvolutionCondition | null;
  /** Seulement pour la forme de base d'une ligne sauvage non légendaire. */
  spawn: SpawnCondition | null;
  /** Quête d'obtention d'un légendaire. */
  quest: string | null;
}

interface LineDefinition {
  type: ElementType;
  rarity: Rarity;
  names: readonly string[];
  animal: string;
  strong: StatKey;
  habitat: string;
  spawn?: Omit<SpawnCondition, 'category'>;
  starter?: true;
  quest?: string;
}

/** Bestiaire : 3 lignes de starters et 40 lignes sauvages (89 formes). */
const LINES: readonly LineDefinition[] = [
  // Starters
  {
    type: 'fire',
    rarity: 'common',
    names: ['Flamorce', 'Pyrandre', 'Salamagma'],
    animal: 'Salamandre tachetée',
    strong: 'atk',
    habitat: 'Starter',
    starter: true,
  },
  {
    type: 'water',
    rarity: 'common',
    names: ['Aquajet', 'Castorrent', 'Castorage'],
    animal: 'Castor d’Europe',
    strong: 'def',
    habitat: 'Starter',
    starter: true,
  },
  {
    type: 'plant',
    rarity: 'common',
    names: ['Florace', 'Hérissylve', 'Bogueron'],
    animal: 'Hérisson d’Europe',
    strong: 'hp',
    habitat: 'Starter',
    starter: true,
  },

  // Eau — sorties sous la pluie
  {
    type: 'water',
    rarity: 'common',
    names: ['Gouttard', 'Rainefoulée', 'Crapaulan'],
    animal: 'Rainette verte, puis grenouille-taureau',
    strong: 'hp',
    habitat: 'Toute sortie sous la pluie',
    spawn: {},
  },
  {
    type: 'water',
    rarity: 'rare',
    names: ['Tritonnet', 'Tritonrun'],
    animal: 'Triton alpestre',
    strong: 'def',
    habitat: 'Pluie, près d’une mare ou d’un étang',
    spawn: { terrainAnyOf: ['pond', 'lake'] },
  },
  {
    type: 'water',
    rarity: 'epic',
    names: ['Loutrillon', 'Loutrapace'],
    animal: 'Loutre d’Europe',
    strong: 'spd',
    habitat: 'Pluie, le long d’une rivière',
    spawn: { terrainAnyOf: ['river'] },
  },
  {
    type: 'water',
    rarity: 'legendary',
    names: ['Saumonarque'],
    animal: 'Saumon atlantique',
    strong: 'hp',
    habitat: 'Quête saisonnière',
    quest: '50 km cumulés sous la pluie en une saison',
  },

  // Plante — trail et forêt
  {
    type: 'plant',
    rarity: 'common',
    names: ['Mulotin', 'Mulotrail', 'Sylvamulot'],
    animal: 'Mulot sylvestre',
    strong: 'hp',
    habitat: 'Tout trail ou chemin forestier',
    spawn: {},
  },
  {
    type: 'plant',
    rarity: 'rare',
    names: ['Écurelan', 'Noisetrail'],
    animal: 'Écureuil roux',
    strong: 'spd',
    habitat: 'Forêt de conifères ou parc boisé',
    spawn: { terrainAnyOf: ['conifer', 'park'] },
  },
  {
    type: 'plant',
    rarity: 'epic',
    names: ['Faonfoulée', 'Brocardrun'],
    animal: 'Chevreuil',
    strong: 'atk',
    habitat: 'Forêt, sortie de plus de 10 km',
    spawn: { terrainAnyOf: ['forest'], minDistanceM: 10_000 },
  },
  {
    type: 'plant',
    rarity: 'legendary',
    names: ['Cerfsylve'],
    animal: 'Cerf élaphe',
    strong: 'hp',
    habitat: 'Quête saisonnière',
    quest: '100 km de trail en forêt en une saison',
  },

  // Ténèbres — sorties de nuit
  {
    type: 'dark',
    rarity: 'common',
    names: ['Pipistrot', 'Chirofoulée', 'Noctaile'],
    animal: 'Pipistrelle commune',
    strong: 'spd',
    habitat: 'Toute sortie de nuit',
    spawn: {},
  },
  {
    type: 'dark',
    rarity: 'rare',
    names: ['Hulotin', 'Hulorun'],
    animal: 'Chouette hulotte',
    strong: 'def',
    habitat: 'Nuit, en forêt ou dans un parc',
    spawn: { terrainAnyOf: ['forest', 'park'] },
  },
  {
    type: 'dark',
    rarity: 'epic',
    names: ['Goupinuit', 'Goupilune'],
    animal: 'Renard roux',
    strong: 'atk',
    habitat: 'Nuit, en périphérie de ville',
    spawn: { terrainAnyOf: ['periurban'] },
  },
  {
    type: 'dark',
    rarity: 'legendary',
    names: ['Duclipse'],
    animal: 'Grand-duc d’Europe',
    strong: 'atk',
    habitat: 'Quête saisonnière',
    quest: '10 sorties de nuit en une saison, dont une de pleine lune',
  },

  // Feu — forte chaleur
  {
    type: 'fire',
    rarity: 'common',
    names: ['Lézarun', 'Ocelézard', 'Varambre'],
    animal: 'Lézard des murailles, puis lézard ocellé',
    strong: 'spd',
    habitat: 'Toute sortie par forte chaleur',
    spawn: {},
  },
  {
    type: 'fire',
    rarity: 'rare',
    names: ['Dardillon', 'Scorpiste'],
    animal: 'Scorpion languedocien',
    strong: 'atk',
    habitat: 'Chaleur, garrigue ou terrain sec et rocailleux',
    spawn: { terrainAnyOf: ['garrigue'] },
  },
  {
    type: 'fire',
    rarity: 'epic',
    names: ['Fennecrun', 'Sirocfen'],
    animal: 'Fennec',
    strong: 'spd',
    habitat: 'Très forte chaleur, sur sable ou plage',
    spawn: { terrainAnyOf: ['sand'], minTemperatureC: 33 },
  },
  {
    type: 'fire',
    rarity: 'legendary',
    names: ['Dromardent'],
    animal: 'Dromadaire',
    strong: 'hp',
    habitat: 'Quête saisonnière',
    quest: '30 km cumulés par forte chaleur en une saison',
  },

  // Électrique — orage
  {
    type: 'electric',
    rarity: 'common',
    names: ['Apivolt', 'Bourdonvolt', 'Frelondre'],
    animal: 'Abeille, puis bourdon et frelon',
    strong: 'atk',
    habitat: 'Toute sortie par temps orageux',
    spawn: {},
  },
  {
    type: 'electric',
    rarity: 'rare',
    names: ['Martinelle', 'Martinéclair'],
    animal: 'Martinet noir',
    strong: 'spd',
    habitat: 'Orage, en ville',
    spawn: { terrainAnyOf: ['urban'] },
  },
  {
    type: 'electric',
    rarity: 'epic',
    names: ['Torpinet', 'Torpilorage'],
    animal: 'Raie torpille de Méditerranée',
    strong: 'atk',
    habitat: 'Orage, sortie en bord de mer',
    spawn: { terrainAnyOf: ['sea'] },
  },
  {
    type: 'electric',
    rarity: 'legendary',
    names: ['Gymnotonnerre'],
    animal: 'Gymnote',
    strong: 'atk',
    habitat: 'Quête saisonnière',
    quest: '3 sorties sous l’orage en une saison',
  },

  // Terre — terrain accidenté et dénivelé
  {
    type: 'earth',
    rarity: 'common',
    names: ['Taupiot', 'Taupetrail', 'Taupemont'],
    animal: 'Taupe d’Europe',
    strong: 'def',
    habitat: 'Toute sortie en terrain accidenté',
    spawn: {},
  },
  {
    type: 'earth',
    rarity: 'rare',
    names: ['Blairelet', 'Blairoc'],
    animal: 'Blaireau européen',
    strong: 'def',
    habitat: 'Chemins de terre, bocage',
    spawn: { terrainAnyOf: ['dirt', 'bocage'] },
  },
  {
    type: 'earth',
    rarity: 'epic',
    names: ['Cabrelan', 'Bouquetroc'],
    animal: 'Bouquetin des Alpes',
    strong: 'atk',
    habitat: 'Plus de 400 m de D+ dans la sortie',
    spawn: { minElevationGainM: 400 },
  },
  {
    type: 'earth',
    rarity: 'legendary',
    names: ['Oursommet'],
    animal: 'Ours brun des Pyrénées',
    strong: 'hp',
    habitat: 'Quête saisonnière',
    quest: '3 000 m de D+ cumulés en une saison',
  },

  // Vent — vent fort
  {
    type: 'wind',
    rarity: 'common',
    names: ['Hirondine', 'Hirondelan', 'Hirondrafale'],
    animal: 'Hirondelle rustique',
    strong: 'spd',
    habitat: 'Toute sortie par vent fort',
    spawn: {},
  },
  {
    type: 'wind',
    rarity: 'rare',
    names: ['Goélet', 'Goélame'],
    animal: 'Goéland argenté',
    strong: 'def',
    habitat: 'Vent fort, en bord de mer ou de lac',
    spawn: { terrainAnyOf: ['sea', 'lake'] },
  },
  {
    type: 'wind',
    rarity: 'epic',
    names: ['Crécevent', 'Crécerafale'],
    animal: 'Faucon crécerelle',
    strong: 'atk',
    habitat: 'Vent fort, en campagne ouverte',
    spawn: { terrainAnyOf: ['rural'] },
  },
  {
    type: 'wind',
    rarity: 'legendary',
    names: ['Aquiléon'],
    animal: 'Aigle royal',
    strong: 'atk',
    habitat: 'Quête saisonnière',
    quest: '5 sorties par vent de 40 km/h ou plus en une saison',
  },

  // Endurance — plus de 15 km
  {
    type: 'endurance',
    rarity: 'common',
    names: ['Trottinon', 'Galopace', 'Étalongue'],
    animal: 'Cheval',
    strong: 'hp',
    habitat: 'Toute sortie de plus de 15 km',
    spawn: {},
  },
  {
    type: 'endurance',
    rarity: 'rare',
    names: ['Pigeolet', 'Messagelan'],
    animal: 'Pigeon voyageur',
    strong: 'spd',
    habitat: 'Plus de 15 km avec une arrivée loin du départ',
    spawn: { linear: true },
  },
  {
    type: 'endurance',
    rarity: 'epic',
    names: ['Cigonnet', 'Cigomigra'],
    animal: 'Cigogne blanche',
    strong: 'hp',
    habitat: 'Sortie de plus de 25 km',
    spawn: { minDistanceM: 25_000 },
  },
  {
    type: 'endurance',
    rarity: 'legendary',
    names: ['Ultralan'],
    animal: 'Sterne arctique',
    strong: 'hp',
    habitat: 'Quête',
    quest: 'Courir un marathon ou plus',
  },

  // Sociable — sorties de groupe
  {
    type: 'social',
    rarity: 'common',
    names: ['Louvelet', 'Louvrelais', 'Loupeloton'],
    animal: 'Loup gris',
    strong: 'atk',
    habitat: 'Toute sortie de groupe',
    spawn: {},
  },
  {
    type: 'social',
    rarity: 'rare',
    names: ['Étourniot', 'Murmuréon'],
    animal: 'Étourneau sansonnet',
    strong: 'spd',
    habitat: 'Sortie de groupe à 5 coureurs ou plus',
    spawn: { minGroupSize: 5 },
  },
  {
    type: 'social',
    rarity: 'epic',
    names: ['Huskiot', 'Attelan'],
    animal: 'Husky de traîneau',
    strong: 'hp',
    habitat: 'Sortie de groupe de plus de 10 km',
    spawn: { minDistanceM: 10_000 },
  },
  {
    type: 'social',
    rarity: 'legendary',
    names: ['Bisonhorde'],
    animal: 'Bison d’Europe',
    strong: 'def',
    habitat: 'Quête de clan',
    quest: '500 km cumulés en clan en une semaine',
  },

  // Normal — sans condition spéciale
  {
    type: 'normal',
    rarity: 'common',
    names: ['Piaflet', 'Moinarun', 'Piafbitume'],
    animal: 'Moineau domestique',
    strong: 'hp',
    habitat: 'Toute sortie, quand aucune autre catégorie ne s’applique',
    spawn: {},
  },
  {
    type: 'normal',
    rarity: 'rare',
    names: ['Matouflet', 'Matouroute'],
    animal: 'Chat européen',
    strong: 'spd',
    habitat: 'Sortie en ville',
    spawn: { terrainAnyOf: ['urban'] },
  },
  {
    type: 'normal',
    rarity: 'epic',
    names: ['Lièvrelet', 'Lièvresprint'],
    animal: 'Lièvre d’Europe',
    strong: 'spd',
    habitat: 'Sortie en campagne, plus rapide que son allure moyenne',
    spawn: { terrainAnyOf: ['rural'], fasterThanUsual: true },
  },
  {
    type: 'normal',
    rarity: 'legendary',
    names: ['Guéparace'],
    animal: 'Guépard',
    strong: 'spd',
    habitat: 'Quête',
    quest: 'Battre son record personnel sur 5 km',
  },
];

/** Identifiant stable dérivé du nom : minuscules, sans accents. */
export function speciesIdFromName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
}

export function baseStatsFor(total: number, strong: StatKey): Stats {
  const strongValue = Math.round(total * STRONG_STAT_SHARE);
  const rest = total - strongValue;
  const each = Math.floor(rest / 3);
  const stats: Stats = { hp: each, atk: each, spd: each, def: each };
  stats[strong] = strongValue;
  // Reste de la division : sur la première stat secondaire, pour un total exact.
  const firstOther = (['hp', 'atk', 'spd', 'def'] as const).find((key) => key !== strong);
  if (firstOther) stats[firstOther] += rest - each * 3;
  return stats;
}

function buildCatalog(): SpeciesDefinition[] {
  const catalog: SpeciesDefinition[] = [];
  for (const line of LINES) {
    const ids = line.names.map(speciesIdFromName);
    const lineId = ids[0] ?? '';
    line.names.forEach((name, index) => {
      const total = STAGE_BASE_TOTALS[line.rarity][index];
      if (total === undefined) {
        throw new Error(`Stade ${index + 1} non prévu pour la rareté ${line.rarity} (${name})`);
      }
      const evolvesTo = ids[index + 1] ?? null;
      catalog.push({
        id: ids[index] ?? '',
        name,
        type: line.type,
        rarity: line.rarity,
        stage: index + 1,
        lineId,
        strongStat: line.strong,
        baseStats: baseStatsFor(total, line.strong),
        animal: line.animal,
        habitat: line.habitat,
        starter: line.starter === true,
        evolvesTo,
        evolveLevel: evolvesTo ? (EVOLUTION_LEVELS[line.rarity][index] ?? null) : null,
        evolveCondition: evolvesTo ? evolutionCondition(line.type, index + 1) : null,
        spawn: index === 0 && line.spawn ? { category: line.type, ...line.spawn } : null,
        quest: line.quest ?? null,
      });
    });
  }
  return catalog;
}

export const SPECIES: readonly SpeciesDefinition[] = buildCatalog();

const SPECIES_BY_ID = new Map(SPECIES.map((species) => [species.id, species]));

export function findSpecies(id: string): SpeciesDefinition | undefined {
  return SPECIES_BY_ID.get(id);
}

export function getSpecies(id: string): SpeciesDefinition {
  const species = SPECIES_BY_ID.get(id);
  if (!species) throw new Error(`Espèce inconnue : ${id}`);
  return species;
}

/** Starters proposés à l'inscription (tuple littéral : utilisable tel quel par les contrats Zod). */
export const STARTER_IDS = ['flamorce', 'aquajet', 'florace'] as const;
export type StarterId = (typeof STARTER_IDS)[number];
