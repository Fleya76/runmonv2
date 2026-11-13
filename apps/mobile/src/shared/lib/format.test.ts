import { describe, expect, it } from 'vitest';
import { formatDistance, formatDuration, formatPace } from './format';

// Intl insère des espaces insécables : on les normalise pour comparer.
const plain = (value: string) => value.replace(/\s/g, ' ');

describe('formatDistance', () => {
  it('affiche les mètres sous 1 km, puis les kilomètres avec deux décimales', () => {
    expect(formatDistance(850.4)).toBe('850 m');
    expect(plain(formatDistance(5_023))).toBe('5,02 km');
    expect(plain(formatDistance(42_195))).toBe('42,20 km');
  });
});

describe('formatDuration', () => {
  it('affiche minutes et secondes, et les heures au-delà', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(1_930)).toBe('32:10');
    expect(formatDuration(3_723)).toBe('1:02:03');
  });
});

describe('formatPace', () => {
  it('calcule l’allure au kilomètre', () => {
    expect(formatPace(1_800, 5_000)).toBe('6:00 /km');
    expect(formatPace(1_590, 5_000)).toBe('5:18 /km');
  });

  it('n’affiche rien de significatif au tout début', () => {
    expect(formatPace(30, 50)).toBe('—');
  });
});
