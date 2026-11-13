/** Les dix types de créatures, chacun lié à une condition de sortie (specs 3 et Bestiaire). */
export const ELEMENT_TYPES = [
  'water',
  'fire',
  'plant',
  'electric',
  'earth',
  'wind',
  'dark',
  'endurance',
  'social',
  'normal',
] as const;

export type ElementType = (typeof ELEMENT_TYPES)[number];

export const ELEMENT_LABELS: Record<ElementType, string> = {
  water: 'Eau',
  fire: 'Feu',
  plant: 'Plante',
  electric: 'Électrique',
  earth: 'Terre',
  wind: 'Vent',
  dark: 'Ténèbres',
  endurance: 'Endurance',
  social: 'Sociable',
  normal: 'Normal',
};

export const TYPE_MULTIPLIER = { strong: 1.3, weak: 0.75, neutral: 1 } as const;

/** Table des types (specs 4.4) : contre qui chaque type attaquant est fort ou faible. */
const TYPE_CHART: Record<ElementType, { strong: ElementType[]; weak: ElementType[] }> = {
  water: { strong: ['fire', 'earth'], weak: ['plant', 'electric'] },
  fire: { strong: ['plant', 'wind'], weak: ['water', 'earth'] },
  plant: { strong: ['water', 'earth'], weak: ['fire', 'wind'] },
  electric: { strong: ['water', 'wind'], weak: ['earth'] },
  earth: { strong: ['electric', 'fire'], weak: ['water', 'plant'] },
  wind: { strong: ['plant', 'dark'], weak: ['electric', 'fire'] },
  dark: { strong: ['social', 'endurance'], weak: ['wind'] },
  endurance: { strong: ['normal', 'wind'], weak: ['dark'] },
  social: { strong: ['endurance', 'normal'], weak: ['dark'] },
  normal: { strong: [], weak: [] },
};

/** Multiplicateur de dégâts d'une attaque de type `attacker` sur une créature de type `defender`. */
export function typeMultiplier(attacker: ElementType, defender: ElementType): number {
  const entry = TYPE_CHART[attacker];
  if (entry.strong.includes(defender)) return TYPE_MULTIPLIER.strong;
  if (entry.weak.includes(defender)) return TYPE_MULTIPLIER.weak;
  return TYPE_MULTIPLIER.neutral;
}
