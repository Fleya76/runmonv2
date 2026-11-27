import { pixelColors } from '@/shared/lib/theme';

/**
 * Style de carte Google (Android) aux couleurs du jeu : une vraie carte, sombre
 * et sobre, sur laquelle les hexagones ressortent. Apple Plans (iOS) ne prend pas
 * de style : il passe en mode sombre (`userInterfaceStyle`).
 */
export const GAME_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: pixelColors.night800 }] },
  { elementType: 'labels.text.fill', stylers: [{ color: pixelColors.night400 }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: pixelColors.night900 }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: pixelColors.night700 }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: pixelColors.night600 }] },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: pixelColors.night400 }],
  },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: pixelColors.night950 }] },
];
