import { describe, expect, it, vi } from 'vitest';
import { getLocale, resolveLocale, setLocale, subscribeLocale } from './locale';
import { defineMessages, pick } from './messages';

describe('resolveLocale', () => {
  it('prend la première langue proposée parmi celles de l’appareil', () => {
    expect(resolveLocale(['de-DE', 'es-MX', 'en-US'])).toBe('es');
    expect(resolveLocale(['en_GB'])).toBe('en');
    expect(resolveLocale(['FR-ca'])).toBe('fr');
  });

  it('se replie sur le français quand aucune langue n’est proposée', () => {
    expect(resolveLocale(['de-DE', 'it-IT'])).toBe('fr');
    expect(resolveLocale([null, undefined])).toBe('fr');
    expect(resolveLocale([])).toBe('fr');
  });
});

describe('setLocale', () => {
  it('prévient les abonnés seulement quand la langue change', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeLocale(listener);
    setLocale('en');
    setLocale('en');
    expect(getLocale()).toBe('en');
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    setLocale('fr');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('pick', () => {
  const messages = defineMessages({
    fr: { title: 'Sortie', count: (n: number) => (n < 2 ? `${n} sortie` : `${n} sorties`) },
    en: { title: 'Run', count: (n: number) => (n === 1 ? `${n} run` : `${n} runs`) },
    es: { title: 'Salida', count: (n: number) => (n === 1 ? `${n} salida` : `${n} salidas`) },
  });

  it('rend les textes de la langue courante ou demandée', () => {
    setLocale('es');
    expect(pick(messages).title).toBe('Salida');
    expect(pick(messages, 'en').count(2)).toBe('2 runs');
    setLocale('fr');
    expect(pick(messages).count(0)).toBe('0 sortie');
  });
});
