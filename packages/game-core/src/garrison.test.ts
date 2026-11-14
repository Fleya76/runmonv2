import { describe, expect, it } from 'vitest';
import { assaultDamage, garrisonMax, garrisonNow, isVulnerable, rentFor } from './garrison.js';

const DAY = 24 * 3600 * 1000;
const now = Date.UTC(2026, 10, 14, 12);

describe('garnison', () => {
  it('remonte de 25 points par jour, jusqu’à 100', () => {
    const zone = { garrison: 40, garrisonAtMs: now - DAY, lastVisitMs: now - DAY, nowMs: now };
    expect(garrisonNow(zone)).toBe(65);
    expect(garrisonNow({ ...zone, garrisonAtMs: now - 12 * 3600 * 1000 })).toBe(52);
    expect(garrisonNow({ ...zone, garrisonAtMs: now - 5 * DAY })).toBe(100);
    expect(garrisonNow({ ...zone, garrisonAtMs: now })).toBe(40);
  });

  it('plafonne à 50 une zone non parcourue depuis 7 jours', () => {
    expect(isVulnerable(now - 6 * DAY, now)).toBe(false);
    expect(isVulnerable(now - 8 * DAY, now)).toBe(true);
    expect(garrisonMax(now - 8 * DAY, now)).toBe(50);
    expect(
      garrisonNow({
        garrison: 100,
        garrisonAtMs: now - 8 * DAY,
        lastVisitMs: now - 8 * DAY,
        nowMs: now,
      }),
    ).toBe(50);
  });
});

describe('assaultDamage', () => {
  it('retire 30 points, sans dépasser la garnison ni 60 points par jour', () => {
    expect(assaultDamage(100, 0)).toBe(30);
    expect(assaultDamage(20, 0)).toBe(20);
    expect(assaultDamage(100, 45)).toBe(15);
    expect(assaultDamage(100, 60)).toBe(0);
  });
});

describe('rentFor', () => {
  it('croît comme la racine du nombre de cellules', () => {
    expect(rentFor(0)).toBe(0);
    expect(rentFor(1)).toBe(10);
    expect(rentFor(100)).toBe(100);
    expect(rentFor(400)).toBe(200);
  });
});
