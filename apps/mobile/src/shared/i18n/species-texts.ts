import { getLocale, type Locale } from './locale';

/**
 * Textes descriptifs des espèces de game-core (animal réel, habitat, quête), en
 * anglais et en espagnol, indexés par le texte français. Un test vérifie que
 * chaque espèce du catalogue est traduite.
 */
type Dictionary = Record<string, { en: string; es: string }>;

export const ANIMALS: Dictionary = {
  'Salamandre tachetée': { en: 'Fire salamander', es: 'Salamandra común' },
  'Castor d’Europe': { en: 'Eurasian beaver', es: 'Castor europeo' },
  'Hérisson d’Europe': { en: 'European hedgehog', es: 'Erizo europeo' },
  'Rainette verte, puis grenouille-taureau': {
    en: 'European tree frog, then bullfrog',
    es: 'Ranita de San Antonio, luego rana toro',
  },
  'Triton alpestre': { en: 'Alpine newt', es: 'Tritón alpino' },
  'Loutre d’Europe': { en: 'Eurasian otter', es: 'Nutria europea' },
  'Saumon atlantique': { en: 'Atlantic salmon', es: 'Salmón atlántico' },
  'Mulot sylvestre': { en: 'Wood mouse', es: 'Ratón de campo' },
  'Écureuil roux': { en: 'Red squirrel', es: 'Ardilla roja' },
  Chevreuil: { en: 'Roe deer', es: 'Corzo' },
  'Cerf élaphe': { en: 'Red deer', es: 'Ciervo común' },
  'Pipistrelle commune': { en: 'Common pipistrelle', es: 'Murciélago enano' },
  'Chouette hulotte': { en: 'Tawny owl', es: 'Cárabo común' },
  'Renard roux': { en: 'Red fox', es: 'Zorro rojo' },
  'Grand-duc d’Europe': { en: 'Eurasian eagle-owl', es: 'Búho real' },
  'Lézard des murailles, puis lézard ocellé': {
    en: 'Common wall lizard, then ocellated lizard',
    es: 'Lagartija roquera, luego lagarto ocelado',
  },
  'Scorpion languedocien': { en: 'Languedoc scorpion', es: 'Escorpión amarillo' },
  Fennec: { en: 'Fennec fox', es: 'Fénec' },
  Dromadaire: { en: 'Dromedary', es: 'Dromedario' },
  'Abeille, puis bourdon et frelon': {
    en: 'Honeybee, then bumblebee and hornet',
    es: 'Abeja, luego abejorro y avispón',
  },
  'Martinet noir': { en: 'Common swift', es: 'Vencejo común' },
  'Raie torpille de Méditerranée': { en: 'Common torpedo ray', es: 'Tembladera' },
  Gymnote: { en: 'Electric eel', es: 'Anguila eléctrica' },
  'Taupe d’Europe': { en: 'European mole', es: 'Topo europeo' },
  'Blaireau européen': { en: 'European badger', es: 'Tejón europeo' },
  'Bouquetin des Alpes': { en: 'Alpine ibex', es: 'Íbice de los Alpes' },
  'Ours brun des Pyrénées': { en: 'Pyrenean brown bear', es: 'Oso pardo pirenaico' },
  'Hirondelle rustique': { en: 'Barn swallow', es: 'Golondrina común' },
  'Goéland argenté': { en: 'Herring gull', es: 'Gaviota argéntea' },
  'Faucon crécerelle': { en: 'Common kestrel', es: 'Cernícalo vulgar' },
  'Aigle royal': { en: 'Golden eagle', es: 'Águila real' },
  Cheval: { en: 'Horse', es: 'Caballo' },
  'Pigeon voyageur': { en: 'Homing pigeon', es: 'Paloma mensajera' },
  'Cigogne blanche': { en: 'White stork', es: 'Cigüeña blanca' },
  'Sterne arctique': { en: 'Arctic tern', es: 'Charrán ártico' },
  'Loup gris': { en: 'Grey wolf', es: 'Lobo gris' },
  'Étourneau sansonnet': { en: 'Common starling', es: 'Estornino pinto' },
  'Husky de traîneau': { en: 'Sled husky', es: 'Husky de trineo' },
  'Bison d’Europe': { en: 'European bison', es: 'Bisonte europeo' },
  'Moineau domestique': { en: 'House sparrow', es: 'Gorrión común' },
  'Chat européen': { en: 'European shorthair cat', es: 'Gato europeo' },
  'Lièvre d’Europe': { en: 'European hare', es: 'Liebre europea' },
  Guépard: { en: 'Cheetah', es: 'Guepardo' },
};

export const HABITATS: Dictionary = {
  Starter: { en: 'Starter', es: 'Inicial' },
  'Toute sortie sous la pluie': {
    en: 'Any run in the rain',
    es: 'Cualquier salida bajo la lluvia',
  },
  'Pluie, près d’une mare ou d’un étang': {
    en: 'Rain, near a pond or a pool',
    es: 'Lluvia, cerca de una charca o un estanque',
  },
  'Pluie, le long d’une rivière': { en: 'Rain, along a river', es: 'Lluvia, a orillas de un río' },
  'Quête saisonnière': { en: 'Seasonal quest', es: 'Búsqueda de temporada' },
  'Tout trail ou chemin forestier': {
    en: 'Any trail or forest path',
    es: 'Cualquier sendero o camino forestal',
  },
  'Forêt de conifères ou parc boisé': {
    en: 'Conifer forest or wooded park',
    es: 'Bosque de coníferas o parque arbolado',
  },
  'Forêt, sortie de plus de 10 km': {
    en: 'Forest, run over 10 km',
    es: 'Bosque, salida de más de 10 km',
  },
  'Toute sortie de nuit': { en: 'Any night run', es: 'Cualquier salida nocturna' },
  'Nuit, en forêt ou dans un parc': {
    en: 'Night, in a forest or a park',
    es: 'De noche, en un bosque o un parque',
  },
  'Nuit, en périphérie de ville': {
    en: 'Night, on the edge of town',
    es: 'De noche, en las afueras de la ciudad',
  },
  'Toute sortie par forte chaleur': {
    en: 'Any run in high heat',
    es: 'Cualquier salida con mucho calor',
  },
  'Chaleur, garrigue ou terrain sec et rocailleux': {
    en: 'Heat, scrubland or dry rocky ground',
    es: 'Calor, matorral o terreno seco y pedregoso',
  },
  'Très forte chaleur, sur sable ou plage': {
    en: 'Extreme heat, on sand or a beach',
    es: 'Calor extremo, sobre arena o en la playa',
  },
  'Toute sortie par temps orageux': {
    en: 'Any run in stormy weather',
    es: 'Cualquier salida con tiempo tormentoso',
  },
  'Orage, en ville': { en: 'Thunderstorm, in town', es: 'Tormenta, en la ciudad' },
  'Orage, sortie en bord de mer': {
    en: 'Thunderstorm, run by the sea',
    es: 'Tormenta, salida junto al mar',
  },
  'Toute sortie en terrain accidenté': {
    en: 'Any run on hilly ground',
    es: 'Cualquier salida por terreno accidentado',
  },
  'Chemins de terre, bocage': { en: 'Dirt tracks, hedgerows', es: 'Caminos de tierra, setos' },
  'Plus de 400 m de D+ dans la sortie': {
    en: 'Over 400 m of elevation gain in the run',
    es: 'Más de 400 m de desnivel positivo en la salida',
  },
  'Toute sortie par vent fort': {
    en: 'Any run in strong wind',
    es: 'Cualquier salida con viento fuerte',
  },
  'Vent fort, en bord de mer ou de lac': {
    en: 'Strong wind, by the sea or a lake',
    es: 'Viento fuerte, junto al mar o a un lago',
  },
  'Vent fort, en campagne ouverte': {
    en: 'Strong wind, in open countryside',
    es: 'Viento fuerte, en campo abierto',
  },
  'Toute sortie de plus de 15 km': {
    en: 'Any run over 15 km',
    es: 'Cualquier salida de más de 15 km',
  },
  'Plus de 15 km avec une arrivée loin du départ': {
    en: 'Over 15 km, finishing far from the start',
    es: 'Más de 15 km con la llegada lejos de la salida',
  },
  'Sortie de plus de 25 km': { en: 'Run over 25 km', es: 'Salida de más de 25 km' },
  Quête: { en: 'Quest', es: 'Búsqueda' },
  'Toute sortie de groupe': { en: 'Any group run', es: 'Cualquier salida en grupo' },
  'Sortie de groupe à 5 coureurs ou plus': {
    en: 'Group run with 5 or more runners',
    es: 'Salida en grupo de 5 corredores o más',
  },
  'Sortie de groupe de plus de 10 km': {
    en: 'Group run over 10 km',
    es: 'Salida en grupo de más de 10 km',
  },
  'Quête de clan': { en: 'Crew quest', es: 'Búsqueda de grupo' },
  'Toute sortie, quand aucune autre catégorie ne s’applique': {
    en: 'Any run, when no other category applies',
    es: 'Cualquier salida, cuando no se aplica ninguna otra categoría',
  },
  'Sortie en ville': { en: 'Run in town', es: 'Salida en la ciudad' },
  'Sortie en campagne, plus rapide que son allure moyenne': {
    en: 'Countryside run, faster than your average pace',
    es: 'Salida por el campo, más rápida que tu ritmo medio',
  },
};

export const QUESTS: Dictionary = {
  '50 km cumulés sous la pluie en une saison': {
    en: '50 km in the rain over a season',
    es: '50 km bajo la lluvia en una temporada',
  },
  '100 km de trail en forêt en une saison': {
    en: '100 km of forest trail over a season',
    es: '100 km de sendero por el bosque en una temporada',
  },
  '10 sorties de nuit en une saison, dont une de pleine lune': {
    en: '10 night runs over a season, one under a full moon',
    es: '10 salidas nocturnas en una temporada, una de ellas con luna llena',
  },
  '30 km cumulés par forte chaleur en une saison': {
    en: '30 km in high heat over a season',
    es: '30 km con mucho calor en una temporada',
  },
  '3 sorties sous l’orage en une saison': {
    en: '3 runs in a thunderstorm over a season',
    es: '3 salidas con tormenta en una temporada',
  },
  '3 000 m de D+ cumulés en une saison': {
    en: '3,000 m of elevation gain over a season',
    es: '3000 m de desnivel positivo en una temporada',
  },
  '5 sorties par vent de 40 km/h ou plus en une saison': {
    en: '5 runs in winds of 40 km/h or more over a season',
    es: '5 salidas con viento de 40 km/h o más en una temporada',
  },
  'Courir un marathon ou plus': { en: 'Run a marathon or longer', es: 'Correr un maratón o más' },
  '500 km cumulés en clan en une semaine': {
    en: '500 km as a crew in one week',
    es: '500 km en grupo en una semana',
  },
  'Battre son record personnel sur 5 km': {
    en: 'Beat your 5 km personal best',
    es: 'Batir tu marca personal en 5 km',
  },
};

/** Texte d'une espèce dans la langue courante ; le français (ou un texte inconnu) reste tel quel. */
export function translateSpeciesText(
  dictionary: Dictionary,
  french: string,
  locale: Locale = getLocale(),
): string {
  if (locale === 'fr') return french;
  return dictionary[french]?.[locale] ?? french;
}

export const animalName = (french: string) => translateSpeciesText(ANIMALS, french);
export const habitatText = (french: string) => translateSpeciesText(HABITATS, french);
export const questText = (french: string) => translateSpeciesText(QUESTS, french);
