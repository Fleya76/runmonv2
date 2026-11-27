import { z } from 'zod';
import type { LatLon, Rings } from './geo.js';

/** Commune lue dans l'API Géo officielle (https://geo.api.gouv.fr), sans clé. */
export interface Commune {
  name: string;
  /** Code INSEE : stable, il sert de graine et d'identifiant des données générées. */
  code: string;
  centre: LatLon;
  rings: Rings;
}

const position = z.tuple([z.number(), z.number()]);
const ring = z.array(position).min(4);
const communesSchema = z.array(
  z.object({
    nom: z.string(),
    code: z.string(),
    centre: z.object({ type: z.literal('Point'), coordinates: position }),
    contour: z.discriminatedUnion('type', [
      z.object({ type: z.literal('Polygon'), coordinates: z.array(ring).min(1) }),
      z.object({ type: z.literal('MultiPolygon'), coordinates: z.array(z.array(ring).min(1)) }),
    ]),
  }),
);

/** Compare deux noms de commune sans accents, casse ni tirets. */
function normalize(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export async function fetchCommune(name: string, postcode: string): Promise<Commune> {
  const url = new URL('https://geo.api.gouv.fr/communes');
  url.searchParams.set('codePostal', postcode);
  url.searchParams.set('fields', 'nom,code,centre,contour');
  url.searchParams.set('format', 'json');
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`API Géo : HTTP ${response.status}`);
  const communes = communesSchema.parse(await response.json());

  const found = communes.find((c) => normalize(c.nom) === normalize(name));
  if (!found) {
    const known = communes.map((c) => c.nom).join(', ') || 'aucune';
    throw new Error(`Commune « ${name} » introuvable pour ${postcode} (communes : ${known}).`);
  }
  // Anneaux extérieurs seulement : les enclaves sont négligeables pour des données de démo.
  const rings: Rings =
    found.contour.type === 'Polygon'
      ? found.contour.coordinates.slice(0, 1)
      : found.contour.coordinates.flatMap((polygon) => polygon.slice(0, 1));
  const [lon, lat] = found.centre.coordinates;
  return { name: found.nom, code: found.code, centre: { lat, lon }, rings };
}
