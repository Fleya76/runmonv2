import { describe, expect, it } from 'vitest';
import { formatNumber } from '../../shared/lib/format';
import {
  isFirstVisit,
  showImportInvite,
  campMessage,
  claimableCount,
  dayPhase,
  homeXpText,
  nextRunPanel,
  questsLabel,
  restBonusPercent,
  type RunState,
  streakLabel,
} from './camp-text';

const creature = (overrides: { canEvolve?: boolean; xpForNextLevel?: number } = {}) => ({
  level: 12,
  xpIntoLevel: 700,
  xpForNextLevel: overrides.xpForNextLevel ?? 3100,
  evolution: { canEvolve: overrides.canEvolve ?? false },
});

const runState = (overrides: Partial<Omit<RunState, 'totals'>> & { activities?: number } = {}) => ({
  streakWeeks: overrides.streakWeeks ?? 0,
  restWeeks: overrides.restWeeks ?? 0,
  restWeekUsed: overrides.restWeekUsed ?? false,
  runsThisWeek: overrides.runsThisWeek ?? 2,
  restDays: overrides.restDays ?? 0,
  totals: { activities: overrides.activities ?? 12 },
});

const calm = {
  drops: 0,
  claimable: 0,
  sieges: 0,
  active: creature(),
  activeName: 'Flamorce',
  run: runState(),
};

describe('dayPhase', () => {
  it('suit l’heure locale', () => {
    expect(dayPhase(6)).toBe('dawn');
    expect(dayPhase(12)).toBe('day');
    expect(dayPhase(19)).toBe('dusk');
    expect(dayPhase(23)).toBe('night');
    expect(dayPhase(3)).toBe('night');
  });
});

describe('claimableCount', () => {
  const item = (completed: boolean, claimed: boolean) => ({ completed, claimed });

  it('compte missions du jour, de la semaine et le coffre prêts à réclamer', () => {
    expect(
      claimableCount({
        items: [item(true, false), item(true, true), item(false, false)],
        weekly: { items: [item(true, false)], chest: { ready: true, claimed: false } },
      }),
    ).toBe(3);
  });

  it('vaut 0 tant que les missions ne sont pas chargées', () => {
    expect(claimableCount(undefined)).toBe(0);
  });
});

describe('campMessage', () => {
  it('met en avant une rencontre avant tout le reste', () => {
    const message = campMessage({ ...calm, drops: 2, claimable: 3, sieges: 1 });
    expect(message.target).toBe('drops');
    expect(message.text).toBe('2 créatures sauvages vous ont suivi !');
  });

  it('annonce une évolution possible, puis les récompenses, puis les sièges', () => {
    expect(
      campMessage({ ...calm, active: creature({ canEvolve: true }), claimable: 1 }).target,
    ).toBe('creature');
    expect(campMessage({ ...calm, claimable: 1, sieges: 1 }).text).toBe(
      'Une récompense vous attend !',
    );
    expect(campMessage({ ...calm, sieges: 1 }).target).toBe('sieges');
  });

  it('donne la distance restante avant le prochain niveau (1 XP = 1 m)', () => {
    expect(campMessage(calm).text).toBe('Encore 2,40 km avant le niveau 13.');
    expect(campMessage(calm).target).toBeNull();
  });

  it('prévient quand la série est menacée, après les sièges', () => {
    const atRisk = runState({ streakWeeks: 3, runsThisWeek: 1 });
    expect(campMessage({ ...calm, sieges: 1, run: atRisk }).target).toBe('sieges');
    expect(campMessage({ ...calm, run: atRisk })).toEqual({
      text: 'Plus qu’une sortie cette semaine pour garder votre série !',
      hint: 'Touchez pour courir',
      target: 'run',
    });
    expect(campMessage({ ...calm, run: runState({ streakWeeks: 3, runsThisWeek: 0 }) }).text).toBe(
      'Encore 2 sorties cette semaine pour garder votre série !',
    );
    // Sans série en cours, rien n'est menacé.
    expect(campMessage({ ...calm, run: runState({ runsThisWeek: 0 }) }).target).toBeNull();
  });

  it('invite à la première sortie', () => {
    const message = campMessage({ ...calm, run: runState({ activities: 0, runsThisWeek: 0 }) });
    expect(message.target).toBe('run');
    expect(message.text).toBe('Flamorce grandit à chaque mètre couru. On y va ?');
  });

  it('gère le niveau maximal et l’absence de créature active', () => {
    expect(campMessage({ ...calm, active: creature({ xpForNextLevel: 0 }) }).text).toBe(
      'Flamorce est au sommet de sa forme.',
    );
    expect(campMessage({ ...calm, active: undefined })).toEqual({
      text: 'Choisissez une créature active pour partir courir.',
      hint: 'Touchez pour voir vos créatures',
      target: 'creatures',
    });
  });

  it('n’envoie pas choisir une créature tant que les créatures chargent', () => {
    expect(campMessage({ ...calm, active: undefined, loading: true })).toEqual({
      text: 'Le camp s’éveille…',
      hint: null,
      target: null,
    });
    // Ce qui est déjà connu passe avant l'attente.
    expect(campMessage({ ...calm, active: undefined, loading: true, drops: 1 }).target).toBe(
      'drops',
    );
  });
});

describe('questsLabel', () => {
  it('accorde le nombre de récompenses', () => {
    expect(questsLabel(0)).toBe('Quêtes');
    expect(questsLabel(1)).toBe('Quêtes, 1 récompense à réclamer');
    expect(questsLabel(3)).toBe('Quêtes, 3 récompenses à réclamer');
  });
});

describe('restBonusPercent', () => {
  it('ajoute 15 % par jour de repos', () => {
    expect(restBonusPercent(0)).toBe(0);
    expect(restBonusPercent(1)).toBe(15);
    expect(restBonusPercent(2)).toBe(30);
  });
});

describe('nextRunPanel', () => {
  const base = { active: creature(), activeName: 'Flamorce', runMissions: 0 };

  it('présente la première sortie sans bonus de repos, encore inconnu du joueur', () => {
    expect(nextRunPanel({ ...base, run: runState({ activities: 0, restDays: 2 }) })).toEqual({
      title: 'Votre première sortie',
      lines: [
        'Flamorce gagne 1 XP par mètre couru.',
        'Une créature sauvage peut vous suivre dès 1 km.',
      ],
    });
  });

  it('met la série menacée en tête et garde 3 lignes au plus', () => {
    const panel = nextRunPanel({
      ...base,
      runMissions: 2,
      run: runState({ streakWeeks: 3, runsThisWeek: 1, restDays: 1 }),
    });
    expect(panel.title).toBe('Prochaine sortie');
    expect(panel.lines).toEqual([
      'Encore 1 sortie pour garder votre série de 3 semaines.',
      'Flamorce : niveau 13 dans 2,40 km.',
      'Bonus de repos : +15 % d’XP.',
    ]);
  });

  it('propose de lancer une série et compte les quêtes de course', () => {
    const panel = nextRunPanel({
      ...base,
      active: undefined,
      runMissions: 1,
      run: runState({ runsThisWeek: 0 }),
    });
    expect(panel.lines).toEqual([
      '2 sorties cette semaine lancent une série : plus de rencontres.',
      '1 quête avance en courant.',
    ]);
  });

  it('a toujours au moins une ligne', () => {
    const panel = nextRunPanel({
      ...base,
      active: creature({ xpForNextLevel: 0 }),
      run: runState(),
    });
    expect(panel.lines).toEqual(['Chaque mètre couru fait progresser votre équipe.']);
  });
});

describe('semaine de repos utilisée (ADR 0035)', () => {
  it('annonce que la série a tenu', () => {
    const run = runState({ streakWeeks: 4, restWeekUsed: true, runsThisWeek: 0 });
    expect(campMessage({ ...calm, run }).text).toBe(
      'Votre série de 4 semaines tient : semaine de repos utilisée.',
    );
  });
});

describe('homeXpText', () => {
  it('dit ce qui est gagné, sans plafond à atteindre', () => {
    expect(homeXpText(1200)).toBe(`${formatNumber(1200)} XP gagnés aujourd’hui sans courir.`);
  });
});

describe('jour de repos (ADR 0035)', () => {
  it('valorise le repos une fois la semaine validée', () => {
    expect(campMessage({ ...calm, run: runState({ restDays: 2, runsThisWeek: 2 }) })).toEqual({
      text: 'Flamorce récupère. Prochaine sortie : +30 % d’XP.',
      hint: null,
      target: null,
    });
  });
});

describe('arriéré de rencontres (ADR 0035)', () => {
  it('compte jusqu’à 3, puis n’affiche plus de dette', () => {
    expect(campMessage({ ...calm, drops: 3 }).text).toBe('3 créatures sauvages vous ont suivi !');
    expect(campMessage({ ...calm, drops: 10 }).text).toBe(
      'Des créatures sauvages vous attendent au camp, sans se presser.',
    );
  });
});

describe('semaine de repos en réserve (ADR 0035)', () => {
  it('ne presse pas de courir quand la série est protégée', () => {
    const protectedRun = runState({ streakWeeks: 5, restWeeks: 1, runsThisWeek: 0 });
    expect(campMessage({ ...calm, run: protectedRun }).text).not.toContain('garder votre série');
    const panel = nextRunPanel({
      active: creature(),
      activeName: 'Flamorce',
      runMissions: 0,
      run: protectedRun,
    });
    expect(panel.lines[0]).toBe(
      'Série de 5 semaines protégée : une semaine de repos est en réserve.',
    );
    expect(streakLabel(protectedRun)).toBe('Série de 5 semaines, semaine de repos en réserve');
  });
});

describe('streakLabel', () => {
  it('dit la série et ce qui manque cette semaine', () => {
    expect(streakLabel(runState({ streakWeeks: 1, runsThisWeek: 2 }))).toBe(
      'Série de 1 semaine, semaine validée',
    );
    expect(streakLabel(runState({ streakWeeks: 4, runsThisWeek: 1 }))).toBe(
      'Série de 4 semaines, 1 sortie à faire cette semaine',
    );
    expect(streakLabel(runState({ runsThisWeek: 0 }))).toBe(
      'Aucune série en cours, 2 sorties à faire cette semaine',
    );
  });
});

describe('isFirstVisit', () => {
  it('vaut tant que le joueur n’a aucune sortie', () => {
    expect(isFirstVisit({ totals: { activities: 0 } })).toBe(true);
    expect(isFirstVisit({ totals: { activities: 1 } })).toBe(false);
    expect(isFirstVisit(undefined)).toBe(false);
  });
});

describe('showImportInvite', () => {
  it('invite à importer tant qu’aucune sortie n’est enregistrée', () => {
    expect(showImportInvite({ totals: { activities: 0 } })).toBe(true);
    expect(showImportInvite({ totals: { activities: 1 } })).toBe(false);
    expect(showImportInvite(undefined)).toBe(false);
  });
});
