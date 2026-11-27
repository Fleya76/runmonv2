import { findSpecies } from '@runmon/game-core';
import { Image, View } from 'react-native';
import { Silhouette } from '@/shared/components/game-icon';
import { creatureSprite, type SpriteSize } from '@/shared/lib/creature-sprites';
import { ELEMENT_STYLE } from '@/shared/lib/element-style';
import { pixelColors } from '@/shared/lib/theme';
import { cn } from '@/shared/lib/utils';

const SIZE_CLASS: Record<SpriteSize, string> = {
  64: 'h-16 w-16',
  128: 'h-32 w-32',
  192: 'h-48 w-48',
};

/**
 * Sprite de l'espèce, ou sa silhouette teintée par son type tant qu'elle n'est pas
 * illustrée. Trois tailles seulement (×1, ×2, ×3 d'une toile 64 × 64) : chacune a
 * ses fichiers pré-agrandis, toute autre échelle serait lissée (floue).
 * Partagé par plusieurs features (créatures, starter, combats, rencontres).
 */
export function CreatureAvatar({
  speciesId,
  size,
  large = false,
  silhouette = false,
  className,
}: {
  speciesId: string;
  size?: SpriteSize;
  /** Raccourci historique pour la taille 128. */
  large?: boolean;
  /** Forme seule, teinte sombre unie : créature encore inconnue (évolution à venir). */
  silhouette?: boolean;
  className?: string;
}) {
  const resolved: SpriteSize = size ?? (large ? 128 : 64);
  const sprite = creatureSprite(speciesId, resolved);
  const species = findSpecies(speciesId);
  return (
    <View
      aria-hidden
      className={cn('items-center justify-center', SIZE_CLASS[resolved], className)}
    >
      {sprite ? (
        <Image
          source={sprite}
          accessible={false}
          resizeMode="contain"
          className={SIZE_CLASS[resolved]}
          // `tintColor` n'a pas de classe : couleur brute de la palette.
          style={silhouette ? { tintColor: pixelColors.night950 } : undefined}
        />
      ) : (
        // Espèce pas encore illustrée, ou inconnue (application plus ancienne que le serveur).
        <Silhouette
          tint={species ? ELEMENT_STYLE[species.type].shade : 'night700'}
          size={resolved}
        />
      )}
    </View>
  );
}
