/**
 * Aléa déterministe. Tout tirage du jeu passe par une graine : la même graine
 * redonne exactement les mêmes résultats, ce qui permet de rejouer un drop ou
 * un combat à l'identique et interdit de « relancer » un tirage côté client.
 */
export interface Rng {
  /** Réel dans [0, 1). */
  next(): number;
  /** Entier dans [min, max] (bornes incluses). */
  int(min: number, max: number): number;
  /** `true` avec la probabilité `p` (bornée à [0, 1]). */
  chance(p: number): boolean;
  /** Élément tiré selon des poids positifs ; `undefined` si la liste est vide ou les poids nuls. */
  weighted<T>(items: readonly T[], weight: (item: T) => number): T | undefined;
  /**
   * État interne courant. `createRng(rng.state())` reprend la suite exactement
   * là où elle s'est arrêtée : un combat stocké entre deux tours reste déterministe.
   */
  state(): number;
}

/** Générateur mulberry32 : rapide, 32 bits d'état, suffisant pour un jeu (pas pour de la crypto). */
export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };

  return {
    next,
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    chance(p) {
      return next() < Math.min(1, Math.max(0, p));
    },
    weighted(items, weight) {
      const weights = items.map((item) => Math.max(0, weight(item)));
      const total = weights.reduce((sum, w) => sum + w, 0);
      if (total <= 0) return undefined;
      let target = next() * total;
      for (let i = 0; i < items.length; i += 1) {
        target -= weights[i] ?? 0;
        if (target < 0) return items[i];
      }
      // Arrondis flottants : le dernier élément de poids non nul.
      for (let i = items.length - 1; i >= 0; i -= 1) {
        if ((weights[i] ?? 0) > 0) return items[i];
      }
      return undefined;
    },
    state() {
      return state;
    },
  };
}

/**
 * Graine 32 bits dérivée d'une chaîne (FNV-1a). Sert à lier un tirage à un
 * objet serveur, par exemple l'identifiant d'une activité : retraiter la même
 * activité redonne le même drop.
 */
export function seedFromString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
