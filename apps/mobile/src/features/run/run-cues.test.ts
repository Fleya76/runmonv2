import { describe, expect, it } from 'vitest';
import { runCues, spokenPace } from './run-cues';

describe('spokenPace', () => {
  it('dit l’allure en minutes et secondes au kilomètre', () => {
    expect(spokenPace(340, 1_000)).toBe('5 minutes 40');
    expect(spokenPace(600, 2_000)).toBe('5 minutes');
    expect(spokenPace(90, 1_000)).toBe('1 minute 30');
  });

  it('se tait quand l’allure n’a pas de sens', () => {
    expect(spokenPace(0, 1_000)).toBeNull();
    expect(spokenPace(600, 0)).toBeNull();
    expect(spokenPace(3_600, 1_000)).toBeNull();
  });
});

describe('runCues', () => {
  it('ne dit rien tant qu’aucun kilomètre n’est franchi', () => {
    expect(runCues(0, 800, 300)).toEqual([]);
    expect(runCues(1_200, 1_900, 600)).toEqual([]);
  });

  it('annonce le kilomètre, l’allure, et la première rencontre possible', () => {
    expect(runCues(980, 1_010, 343)).toEqual([
      'Kilomètre 1. Allure moyenne : 5 minutes 40 au kilomètre.',
      'Une créature peut maintenant croiser votre route.',
    ]);
    expect(runCues(1_990, 2_005, 720)).toEqual([
      'Kilomètre 2. Allure moyenne : 5 minutes 59 au kilomètre.',
    ]);
  });

  it('annonce une rencontre de plus à 5 et 10 km, pas au-delà', () => {
    expect(runCues(4_990, 5_000, 1_800)[1]).toBe('Une rencontre de plus est possible.');
    expect(runCues(9_990, 10_000, 3_600)[1]).toBe('Une rencontre de plus est possible.');
    expect(runCues(14_990, 15_000, 5_400)).toHaveLength(1);
  });

  it('rattrape plusieurs kilomètres franchis d’un coup', () => {
    expect(runCues(900, 3_100, 1_000).filter((cue) => cue.startsWith('Kilomètre'))).toHaveLength(3);
  });
});
