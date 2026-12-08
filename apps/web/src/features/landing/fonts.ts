import { Pixelify_Sans, Silkscreen } from 'next/font/google';

/**
 * Polices Pixel Art du jeu (licence OFL), les mêmes que sur le mobile.
 * Auto-hébergées par Next au build : aucun appel à Google depuis le navigateur.
 * Exposées en `font-pixel` et `font-micro` (globals.css).
 */
export const pixelFont = Pixelify_Sans({
  subsets: ['latin'],
  weight: ['500', '700'],
  variable: '--font-pixelify',
  display: 'swap',
});

export const microFont = Silkscreen({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-silkscreen',
  display: 'swap',
});
