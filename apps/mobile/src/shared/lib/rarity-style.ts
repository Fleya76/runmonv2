import type { Rarity } from '@runmon/game-core';
import type { PillTone } from '@/shared/components/pill';

/**
 * Raretés (docs/design/direction-artistique.md § 2.1) : un liseré de cadre et une
 * étiquette, jamais la couleur seule.
 */
export const RARITY_STYLE: Record<
  Rarity,
  { ring: 'stone' | 'sky' | 'violet' | 'gold'; tone: PillTone; rank: number }
> = {
  common: { ring: 'stone', tone: 'common', rank: 0 },
  rare: { ring: 'sky', tone: 'rare', rank: 1 },
  epic: { ring: 'violet', tone: 'epic', rank: 2 },
  legendary: { ring: 'gold', tone: 'legendary', rank: 3 },
};
