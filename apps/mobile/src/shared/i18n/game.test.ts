import { MOVE_IDS, SPECIES, SUPPORT_CONDITIONS } from '@runmon/game-core';
import { afterEach, describe, expect, it } from 'vitest';
import { MISSION_IDS, MISSION_TITLES, MOVE_TEXTS, missionTitle, runConditionText } from './game';
import { setLocale } from './locale';
import { ANIMALS, HABITATS, QUESTS } from './species-texts';

const TRANSLATED = ['en', 'es'] as const;

describe('vocabulaire du jeu', () => {
  afterEach(() => setLocale('fr'));

  it('traduit chaque capacité et chaque mission de game-core', () => {
    for (const locale of TRANSLATED) {
      expect(Object.keys(MOVE_TEXTS[locale]).sort()).toEqual([...MOVE_IDS].sort());
      expect(Object.keys(MISSION_TITLES[locale]).sort()).toEqual([...MISSION_IDS].sort());
    }
  });

  it('traduit chaque condition de course (soutien et évolution)', () => {
    const conditions = [
      ...Object.values(SUPPORT_CONDITIONS),
      ...SPECIES.flatMap((species) => (species.evolveCondition ? [species.evolveCondition] : [])),
    ];
    expect(conditions.length).toBeGreaterThan(10);
    for (const locale of TRANSLATED) {
      for (const condition of conditions) {
        expect(runConditionText(condition, locale)).not.toBe(condition.description);
      }
    }
    expect(runConditionText(SUPPORT_CONDITIONS.earth, 'en')).toBe('500 m of elevation gain');
  });

  it('garde le texte du serveur en français, et pour une mission inconnue', () => {
    expect(missionTitle('move-3k', 'Parcourez 3 km')).toBe('Parcourez 3 km');
    setLocale('es');
    expect(missionTitle('move-3k', 'Parcourez 3 km')).toBe('Recorre 3 km');
    expect(missionTitle('nouvelle', 'Nouvelle mission')).toBe('Nouvelle mission');
  });
});

describe('textes des espèces', () => {
  it('traduit l’animal, l’habitat et la quête de chaque espèce', () => {
    for (const species of SPECIES) {
      expect(ANIMALS[species.animal], species.animal).toBeDefined();
      expect(HABITATS[species.habitat], species.habitat).toBeDefined();
      if (species.quest) expect(QUESTS[species.quest], species.quest).toBeDefined();
    }
  });
});
