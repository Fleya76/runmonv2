import { type CreatureState } from './creature.js';
import { RULES } from './rules.js';
import { getSpecies } from './species.js';
import { STAT_KEYS, type StatKey } from './stats.js';

/** Rôle de combat d'une ligne, déduit de sa stat forte (ADR 0018). */
export const ROLES = ['striker', 'bulwark', 'scout', 'guardian'] as const;
export type Role = (typeof ROLES)[number];

const ROLE_BY_STAT: Record<StatKey, Role> = {
  atk: 'striker',
  hp: 'bulwark',
  spd: 'scout',
  def: 'guardian',
};

export const ROLE_LABELS: Record<Role, { name: string; passive: string }> = {
  striker: {
    name: 'Frappeur',
    passive: 'Inflige 10 % de dégâts en plus tant que ses PV dépassent la moitié.',
  },
  bulwark: {
    name: 'Rempart',
    passive: 'Subit 10 % de dégâts en moins quand ses PV passent sous la moitié.',
  },
  scout: {
    name: 'Éclaireur',
    passive: 'Inflige 15 % de dégâts en plus le tour où il entre en jeu.',
  },
  guardian: {
    name: 'Gardien',
    passive: 'Subit 15 % de dégâts en moins le tour où il entre en jeu.',
  },
};

export function roleOf(speciesId: string): Role {
  return ROLE_BY_STAT[getSpecies(speciesId).strongStat];
}

export interface RoleSituation {
  role: Role;
  /** PV restants, entre 0 et 1. */
  hpShare: number;
  /** La créature est entrée en jeu ce tour-ci. */
  justEntered: boolean;
}

/**
 * Facteur de dégâts dû aux rôles de l'attaquant et de la cible. Sans aléa : le
 * moteur et l'IA lisent la même valeur, et un combat se rejoue à l'identique.
 */
export function roleDamageFactor(attacker: RoleSituation, target: RoleSituation): number {
  const R = RULES.roles;
  let factor = 1;
  if (attacker.role === 'striker' && attacker.hpShare > 0.5) factor *= 1 + R.strikerBonus;
  if (attacker.role === 'scout' && attacker.justEntered) factor *= 1 + R.scoutBonus;
  if (target.role === 'bulwark' && target.hpShare < 0.5) factor *= 1 - R.bulwarkReduction;
  if (target.role === 'guardian' && target.justEntered) factor *= 1 - R.guardianReduction;
  return factor;
}

/** Spécialité d'une créature : ce que ses sorties ont le plus entraîné (ADR 0018). */
export const SPECIALTIES = ['endurance', 'climber', 'sprinter', 'steady'] as const;
export type Specialty = (typeof SPECIALTIES)[number];

const SPECIALTY_BY_STAT: Record<StatKey, Specialty> = {
  hp: 'endurance',
  atk: 'climber',
  spd: 'sprinter',
  def: 'steady',
};

export const SPECIALTY_LABELS: Record<Specialty, { name: string; earnedBy: string }> = {
  endurance: { name: 'Endurant', earnedBy: 'les longues distances' },
  climber: { name: 'Grimpeur', earnedBy: 'le dénivelé' },
  sprinter: { name: 'Sprinteur', earnedBy: 'les allures rapides' },
  steady: { name: 'Régulier', earnedBy: 'la régularité des sorties' },
};

/**
 * Spécialité acquise : la stat la plus entraînée, si elle domine nettement
 * (assez de points, et une part suffisante du total). `null` sinon.
 */
export function specialtyOf(creature: Pick<CreatureState, 'trainingPoints'>): Specialty | null {
  const { minPoints, minShare } = RULES.specialty;
  const points = creature.trainingPoints;
  const total = STAT_KEYS.reduce((sum, key) => sum + points[key], 0);
  if (total < minPoints) return null;
  let best: StatKey = 'hp';
  for (const key of STAT_KEYS) if (points[key] > points[best]) best = key;
  return points[best] / total >= minShare ? SPECIALTY_BY_STAT[best] : null;
}
