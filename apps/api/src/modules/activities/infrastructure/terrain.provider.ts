import { Injectable, Logger } from '@nestjs/common';
import { TERRAIN_TAGS, type TerrainTag, thinTrack } from '@runmon/game-core';
import { z } from 'zod';

interface Position {
  lat: number;
  lon: number;
}

/**
 * Milieux traversés par une sortie (forêt, parc, eau, sentier…). Une panne
 * n'empêche jamais d'enregistrer la sortie : on obtient `[]`, et seules les
 * créatures qui n'exigent pas de milieu peuvent apparaître.
 */
export abstract class TerrainProvider {
  abstract lookup(route: readonly Position[]): Promise<TerrainTag[]>;
}

/** Aucun milieu (tests, ou fournisseur désactivé). */
export class NoTerrainProvider extends TerrainProvider {
  lookup(): Promise<TerrainTag[]> {
    return Promise.resolve([]);
  }
}

const TIMEOUT_MS = 4_000;
/** Points du tracé envoyés : un tous les quelques centaines de mètres suffit. */
const ROUTE_SAMPLE = 30;
const AROUND_M = 75;

const URBAN_LANDUSE = ['residential', 'commercial', 'retail', 'industrial'];
const RURAL_LANDUSE = ['farmland', 'meadow', 'orchard', 'vineyard'];
const UNPAVED = ['dirt', 'ground', 'earth', 'unpaved', 'gravel', 'fine_gravel', 'grass', 'sand'];

const osmSchema = z.object({
  elements: z.array(z.object({ tags: z.record(z.string(), z.string()).default({}) })),
});

/**
 * Traduit les étiquettes OpenStreetMap des objets proches du tracé en milieux du
 * jeu. Tout format inattendu donne `[]`.
 */
export function terrainFromOsm(body: unknown): TerrainTag[] {
  const parsed = osmSchema.safeParse(body);
  if (!parsed.success) return [];
  const found = new Set<TerrainTag>();
  let urban = false;
  let rural = false;

  for (const { tags } of parsed.data.elements) {
    const { landuse, natural, leisure, waterway, highway, water, surface } = tags;
    if (landuse === 'forest' || natural === 'wood') {
      found.add('forest');
      if (tags['leaf_type'] === 'needleleaved') found.add('conifer');
    }
    if (leisure === 'park' || leisure === 'garden' || leisure === 'nature_reserve') {
      found.add('park');
    }
    if (natural === 'water') {
      if (water === 'river' || water === 'canal') found.add('river');
      else if (water === 'lake' || water === 'reservoir') found.add('lake');
      else found.add('pond');
    }
    if (waterway === 'river' || waterway === 'stream' || waterway === 'canal') found.add('river');
    if (natural === 'coastline') found.add('sea');
    if (natural === 'beach' || natural === 'sand' || natural === 'dune') found.add('sand');
    if (natural === 'scrub' || natural === 'heath') found.add('garrigue');
    if (natural === 'tree_row' || tags['barrier'] === 'hedge') found.add('bocage');
    if (highway === 'path' || highway === 'track') {
      found.add('trail');
      if (highway === 'track' || (surface && UNPAVED.includes(surface))) found.add('dirt');
    }
    if (landuse && URBAN_LANDUSE.includes(landuse)) urban = true;
    if (landuse && RURAL_LANDUSE.includes(landuse)) rural = true;
  }

  if (urban && rural) found.add('periurban');
  else if (urban) found.add('urban');
  else if (rural) found.add('rural');
  // Ordre du catalogue : résultat stable pour un même tracé.
  return TERRAIN_TAGS.filter((tag) => found.has(tag));
}

/** Requête Overpass : objets utiles à moins de 75 m du tracé (échantillonné et arrondi). */
export function overpassQuery(route: readonly Position[]): string {
  const line = thinTrack(route, ROUTE_SAMPLE)
    .map((point) => `${point.lat.toFixed(4)},${point.lon.toFixed(4)}`)
    .join(',');
  const near = `(around:${AROUND_M},${line})`;
  return [
    '[out:json][timeout:4];',
    '(',
    `nwr${near}[landuse~"^(forest|residential|commercial|retail|industrial|farmland|meadow|orchard|vineyard)$"];`,
    `nwr${near}[natural~"^(wood|water|beach|sand|dune|scrub|heath|coastline|tree_row)$"];`,
    `nwr${near}[leisure~"^(park|garden|nature_reserve)$"];`,
    `way${near}[waterway~"^(river|stream|canal)$"];`,
    `way(around:30,${line})[highway~"^(path|track)$"];`,
    `way${near}[barrier=hedge];`,
    ');',
    'out tags 400;',
  ].join('');
}

/**
 * OpenStreetMap par l'API Overpass (ADR 0016). Seul un tracé échantillonné et
 * arrondi à ~10 m est envoyé, sans identité du joueur. Le service public est
 * limité en débit : en production, pointer `TERRAIN_OVERPASS_URL` vers une
 * instance dédiée.
 */
@Injectable()
export class OverpassTerrainProvider extends TerrainProvider {
  private readonly logger = new Logger(OverpassTerrainProvider.name);

  constructor(private readonly url: string) {
    super();
  }

  async lookup(route: readonly Position[]): Promise<TerrainTag[]> {
    if (route.length < 2) return [];
    try {
      const response = await fetch(this.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          'user-agent': 'runmon-api',
        },
        body: new URLSearchParams({ data: overpassQuery(route) }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        this.logger.warn(`Overpass a répondu ${response.status}`);
        return [];
      }
      return terrainFromOsm(await response.json());
    } catch (error) {
      this.logger.warn(
        `Overpass indisponible : ${error instanceof Error ? error.message : 'erreur'}`,
      );
      return [];
    }
  }
}
