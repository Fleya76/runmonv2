import { type ElementType } from './elements.js';
import { RULES } from './rules.js';
import { getSpecies } from './species.js';

/** Essences gagnées par type. Un type absent vaut 0. */
export type Essences = Partial<Record<ElementType, number>>;

/**
 * Essences d'une sortie : `perKmPerCategory` par km complet crédité, pour chaque
 * type activé. Basé sur l'XP créditée, donc soumis au plafond quotidien.
 */
export function essencesForRun(
  categories: readonly ElementType[],
  creditedXp: number,
  /** Type de la créature active : il reçoit en plus les Essences d'affinité (règles v6). */
  affinityType?: ElementType,
): Essences {
  const km = Math.floor(creditedXp / 1000);
  if (km <= 0) return {};
  const amount = km * RULES.essences.perKmPerCategory;
  const essences: Essences = Object.fromEntries(categories.map((type) => [type, amount]));
  if (affinityType) {
    essences[affinityType] = (essences[affinityType] ?? 0) + km * RULES.essences.affinityPerKm;
  }
  return essences;
}

/** Coût en Essences d'une évolution sans sa condition de sortie ; `null` au stade final. */
export function evolutionEssenceCost(
  speciesId: string,
): { type: ElementType; amount: number } | null {
  const species = getSpecies(speciesId);
  if (!species.evolvesTo) return null;
  return { type: species.type, amount: RULES.essences.evolutionCostPerStage * species.stage };
}
