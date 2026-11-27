import type { ImageSourcePropType } from 'react-native';
import { GENERATED_CREATURE_SPRITES } from './creature-sprites.generated';

/**
 * Tailles d'affichage d'un sprite 64 × 64 : ×1, ×2, ×3 (docs/design/direction-artistique.md).
 * Chacune a ses fichiers pré-agrandis au plus proche voisin, car React Native lisse
 * toute image mise à l'échelle.
 */
export type SpriteSize = 64 | 128 | 192;

/**
 * Le Bestiaire est illustré progressivement : une espèce absente du registre
 * s'affiche en silhouette. Registre généré par `pnpm --filter @runmon/mobile sprites`
 * (Metro exige des imports statiques).
 */
export const CREATURE_SPRITE_IDS: readonly string[] = Object.keys(GENERATED_CREATURE_SPRITES[64]);

export function creatureSprite(
  speciesId: string,
  size: SpriteSize = 64,
): ImageSourcePropType | undefined {
  const sprites = GENERATED_CREATURE_SPRITES[size];
  return Object.hasOwn(sprites, speciesId) ? sprites[speciesId] : undefined;
}
