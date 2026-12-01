import type { ElementType } from '@runmon/game-core';
import type { PixelColor } from '@runmon/ui';
import type { PixelIconName } from './pixel-art';

/**
 * Identité visuelle des types (docs/design/direction-artistique.md § 2.1) : une
 * icône, une couleur, une teinte sombre (silhouettes, fonds de fiche). Les classes
 * sont écrites en entier : Tailwind ne génère pas une classe construite à l'exécution.
 */
export const ELEMENT_STYLE: Record<
  ElementType,
  {
    icon: PixelIconName;
    color: PixelColor;
    shade: PixelColor;
    /** Fond sombre du type (fiche, arène). */
    shadeClass: string;
    /** Bande de couleur à gauche (capacités). */
    stripeClass: string;
    /** Remplissage dans la couleur du type (étincelles, pastilles). */
    fillClass: string;
  }
> = {
  water: {
    icon: 'water',
    color: 'typeWater',
    shade: 'skyDark',
    shadeClass: 'bg-sky-dark',
    stripeClass: 'border-l-type-water',
    fillClass: 'bg-type-water',
  },
  fire: {
    icon: 'fire',
    color: 'typeFire',
    shade: 'emberDark',
    shadeClass: 'bg-ember-dark',
    stripeClass: 'border-l-type-fire',
    fillClass: 'bg-type-fire',
  },
  plant: {
    icon: 'plant',
    color: 'typePlant',
    shade: 'leafDark',
    shadeClass: 'bg-leaf-dark',
    stripeClass: 'border-l-type-plant',
    fillClass: 'bg-type-plant',
  },
  electric: {
    icon: 'electric',
    color: 'typeElectric',
    shade: 'goldDark',
    shadeClass: 'bg-gold-dark',
    stripeClass: 'border-l-type-electric',
    fillClass: 'bg-type-electric',
  },
  earth: {
    icon: 'earth',
    color: 'typeEarth',
    shade: 'bark',
    shadeClass: 'bg-bark',
    stripeClass: 'border-l-type-earth',
    fillClass: 'bg-type-earth',
  },
  wind: {
    icon: 'wind',
    color: 'typeWind',
    shade: 'night600',
    shadeClass: 'bg-night-600',
    stripeClass: 'border-l-type-wind',
    fillClass: 'bg-type-wind',
  },
  dark: {
    icon: 'dark',
    color: 'typeDark',
    shade: 'violetDark',
    shadeClass: 'bg-violet-dark',
    stripeClass: 'border-l-type-dark',
    fillClass: 'bg-type-dark',
  },
  endurance: {
    icon: 'endurance',
    color: 'typeEndurance',
    shade: 'rubyDark',
    shadeClass: 'bg-ruby-dark',
    stripeClass: 'border-l-type-endurance',
    fillClass: 'bg-type-endurance',
  },
  social: {
    icon: 'social',
    color: 'typeSocial',
    shade: 'skyDark',
    shadeClass: 'bg-sky-dark',
    stripeClass: 'border-l-type-social',
    fillClass: 'bg-type-social',
  },
  normal: {
    icon: 'normal',
    color: 'typeNormal',
    shade: 'night600',
    shadeClass: 'bg-night-600',
    stripeClass: 'border-l-type-normal',
    fillClass: 'bg-type-normal',
  },
};
