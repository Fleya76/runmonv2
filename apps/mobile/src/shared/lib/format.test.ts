import { afterEach, describe, expect, it } from 'vitest';
import { setLocale } from '../i18n/locale';
import { formatDistance, formatDuration, formatNumber, formatPace, formatTimeLeft } from './format';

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

describe('formatTimeLeft', () => {
  const now = Date.parse('2026-11-13T12:00:00Z');
  it('arrondit aux heures, puis aux minutes', () => {
    expect(formatTimeLeft('2026-11-14T11:30:00Z', now)).toBe('23 h');
    expect(formatTimeLeft('2026-11-13T12:40:00Z', now)).toBe('40 min');
    expect(formatTimeLeft('2026-11-13T12:00:30Z', now)).toBe('moins d’une minute');
  });
});

describe('formats selon la langue', () => {
  afterEach(() => setLocale('fr'));

  it('suit la langue courante pour les décimales et les textes', () => {
    setLocale('en');
    expect(formatDistance(5_023)).toBe('5.02 km');
    expect(formatNumber(12_500)).toBe('12,500');
    expect(formatTimeLeft('2026-11-13T12:00:30Z', Date.parse('2026-11-13T12:00:00Z'))).toBe(
      'under a minute',
    );
    setLocale('es');
    expect(plain(formatDistance(5_023))).toBe('5,02 km');
  });
});
