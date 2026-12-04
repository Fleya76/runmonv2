import { RULES } from '@runmon/game-core';
import { defineMessages } from '../../shared/i18n/messages';

const IMPORT_DAYS = RULES.import.maxAgeDays;

export const campMessages = defineMessages({
  fr: {
    bubble: {
      manyDrops: 'Des créatures sauvages vous attendent au camp, sans se presser.',
      seeRarest: 'Touchez pour voir la plus rare',
      drops: (n: number) =>
        n > 1 ? `${n} créatures sauvages vous ont suivi !` : 'Une créature sauvage vous a suivi !',
      fight: 'Touchez pour l’affronter',
      canEvolve: (name: string) => `${name} est prête à évoluer !`,
      openSheet: 'Touchez pour ouvrir sa fiche',
      rewards: (n: number) =>
        n > 1 ? `${n} récompenses vous attendent !` : 'Une récompense vous attend !',
      seeQuests: 'Touchez pour voir vos quêtes',
      sieges: (n: number) => (n > 1 ? `${n} sièges à jouer.` : 'Un siège vous attend.'),
      launch: 'Touchez pour le lancer',
      restUsed: (weeks: string) => `Votre série de ${weeks} tient : semaine de repos utilisée.`,
      streakAtRisk: (n: number) =>
        n > 1
          ? `Encore ${n} sorties cette semaine pour garder votre série !`
          : 'Plus qu’une sortie cette semaine pour garder votre série !',
      goRun: 'Touchez pour courir',
      waking: 'Le camp s’éveille…',
      pickActive: 'Choisissez une créature active pour partir courir.',
      seeCreatures: 'Touchez pour voir vos créatures',
      firstRun: (name: string) => `${name} grandit à chaque mètre couru. On y va ?`,
      firstRunHint: 'Touchez pour votre première sortie',
      resting: (name: string, bonus: number) =>
        `${name} récupère. Prochaine sortie : +${bonus} % d’XP.`,
      maxed: (name: string) => `${name} est au sommet de sa forme.`,
      toNextLevel: (distance: string, level: number) =>
        `Encore ${distance} avant le niveau ${level}.`,
    },
    panel: {
      firstTitle: 'Votre première sortie',
      xpPerMeter: (name: string) => `${name} gagne 1 XP par mètre couru.`,
      xpPerMeterGeneric: 'Votre créature active gagne 1 XP par mètre couru.',
      dropFrom1km: 'Une créature sauvage peut vous suivre dès 1 km.',
      protected: (weeks: string) =>
        `Série de ${weeks} protégée : une semaine de repos est en réserve.`,
      keepStreak: (n: number, weeks: string) =>
        `Encore ${n > 1 ? `${n} sorties` : '1 sortie'} pour garder votre série de ${weeks}.`,
      startStreak: (n: number) =>
        n > 1
          ? `${n} sorties cette semaine lancent une série : plus de rencontres.`
          : 'Encore 1 sortie cette semaine pour lancer une série : plus de rencontres.',
      nextLevel: (name: string, level: number, distance: string) =>
        `${name} : niveau ${level} dans ${distance}.`,
      restBonus: (bonus: number) => `Bonus de repos : +${bonus} % d’XP.`,
      quests: (n: number) =>
        n > 1 ? `${n} quêtes avancent en courant.` : '1 quête avance en courant.',
      progress: 'Chaque mètre couru fait progresser votre équipe.',
      title: 'Prochaine sortie',
      runLabel: 'Courir : commencer une sortie',
      run: 'Courir',
    },
    weeks: (n: string, plural: boolean) => (plural ? `${n} semaines` : '1 semaine'),
    questsLabel: (n: string, plural: boolean) =>
      plural ? `Quêtes, ${n} récompenses à réclamer` : 'Quêtes, 1 récompense à réclamer',
    streak: {
      of: (weeks: string) => `Série de ${weeks}`,
      none: 'Aucune série en cours',
      done: (base: string) => `${base}, semaine validée`,
      rest: (base: string) => `${base}, semaine de repos en réserve`,
      missing: (base: string, n: number) =>
        n > 1
          ? `${base}, ${n} sorties à faire cette semaine`
          : `${base}, 1 sortie à faire cette semaine`,
    },
    homeXp: (xp: string) => `${xp} XP gagnés aujourd’hui sans courir.`,
    runXpExample: (xp: string) => `En courant : 1 XP par mètre, soit ${xp} XP pour 5 km.`,
    importInvite: {
      title: 'Vous courez déjà avec une montre ?',
      body: `Importez vos sorties des ${IMPORT_DAYS} derniers jours depuis Strava, Apple Santé ou Health Connect : elles comptent tout de suite pour vos créatures.`,
      action: 'Importer mes sorties',
    },
    scene: {
      wild: 'Une créature sauvage vous a suivi : voir la rencontre',
      openSheet: 'Ouvre sa fiche',
      active: (name: string, level: number) => `${name}, niveau ${level}, créature active`,
    },
    loading: 'Chargement du camp',
    quick: {
      quests: 'Quêtes',
      drops: 'Rencontres',
      dropsLabel: (n: number) => (n > 0 ? `Rencontres, ${n} en attente` : 'Rencontres'),
      streak: 'Série',
      crew: 'Équipe',
      crewLabel: 'Équipe et boss de la semaine',
    },
    interrupted: 'Une sortie interrompue a été retrouvée.',
    resumeOrSave: 'La reprendre ou l’enregistrer',
  },
  en: {
    bubble: {
      manyDrops: 'Wild creatures are waiting for you at camp, no rush.',
      seeRarest: 'Tap to see the rarest',
      drops: (n: number) =>
        n === 1 ? 'A wild creature followed you!' : `${n} wild creatures followed you!`,
      fight: 'Tap to fight it',
      canEvolve: (name: string) => `${name} is ready to evolve!`,
      openSheet: 'Tap to open its profile',
      rewards: (n: number) => (n === 1 ? 'A reward is waiting!' : `${n} rewards are waiting!`),
      seeQuests: 'Tap to see your quests',
      sieges: (n: number) => (n === 1 ? 'A siege is waiting.' : `${n} sieges to play.`),
      launch: 'Tap to start it',
      restUsed: (weeks: string) => `Your ${weeks} streak holds: rest week used.`,
      streakAtRisk: (n: number) =>
        n === 1
          ? 'Just one more run this week to keep your streak!'
          : `${n} more runs this week to keep your streak!`,
      goRun: 'Tap to run',
      waking: 'The camp is waking up…',
      pickActive: 'Choose an active creature to go for a run.',
      seeCreatures: 'Tap to see your creatures',
      firstRun: (name: string) => `${name} grows with every metre you run. Shall we?`,
      firstRunHint: 'Tap for your first run',
      resting: (name: string, bonus: number) => `${name} is recovering. Next run: +${bonus}% XP.`,
      maxed: (name: string) => `${name} is in peak form.`,
      toNextLevel: (distance: string, level: number) => `${distance} to go until level ${level}.`,
    },
    panel: {
      firstTitle: 'Your first run',
      xpPerMeter: (name: string) => `${name} earns 1 XP per metre run.`,
      xpPerMeterGeneric: 'Your active creature earns 1 XP per metre run.',
      dropFrom1km: 'A wild creature may follow you from 1 km.',
      protected: (weeks: string) => `${weeks} streak protected: a rest week is banked.`,
      keepStreak: (n: number, weeks: string) =>
        `${n === 1 ? '1 more run' : `${n} more runs`} to keep your ${weeks} streak.`,
      startStreak: (n: number) =>
        n === 1
          ? '1 more run this week starts a streak: more encounters.'
          : `${n} runs this week start a streak: more encounters.`,
      nextLevel: (name: string, level: number, distance: string) =>
        `${name}: level ${level} in ${distance}.`,
      restBonus: (bonus: number) => `Rest bonus: +${bonus}% XP.`,
      quests: (n: number) =>
        n === 1 ? '1 quest moves forward as you run.' : `${n} quests move forward as you run.`,
      progress: 'Every metre you run helps your team grow.',
      title: 'Next run',
      runLabel: 'Run: start a run',
      run: 'Run',
    },
    weeks: (n: string, plural: boolean) => (plural ? `${n}-week` : '1-week'),
    questsLabel: (n: string, plural: boolean) =>
      plural ? `Quests, ${n} rewards to claim` : 'Quests, 1 reward to claim',
    streak: {
      of: (weeks: string) => `${weeks} streak`,
      none: 'No streak in progress',
      done: (base: string) => `${base}, week complete`,
      rest: (base: string) => `${base}, rest week banked`,
      missing: (base: string, n: number) =>
        n === 1 ? `${base}, 1 run left this week` : `${base}, ${n} runs left this week`,
    },
    homeXp: (xp: string) => `${xp} XP earned today without running.`,
    runXpExample: (xp: string) => `Running: 1 XP per metre, so ${xp} XP for 5 km.`,
    importInvite: {
      title: 'Already running with a watch?',
      body: `Import your runs from the last ${IMPORT_DAYS} days from Strava, Apple Health or Health Connect: they count for your creatures right away.`,
      action: 'Import my runs',
    },
    scene: {
      wild: 'A wild creature followed you: see the encounter',
      openSheet: 'Opens its profile',
      active: (name: string, level: number) => `${name}, level ${level}, active creature`,
    },
    loading: 'Loading camp',
    quick: {
      quests: 'Quests',
      drops: 'Encounters',
      dropsLabel: (n: number) => (n > 0 ? `Encounters, ${n} pending` : 'Encounters'),
      streak: 'Streak',
      crew: 'Crew',
      crewLabel: 'Crew and weekly boss',
    },
    interrupted: 'An interrupted run was found.',
    resumeOrSave: 'Resume or save it',
  },
  es: {
    bubble: {
      manyDrops: 'Unas criaturas salvajes te esperan en el campamento, sin prisa.',
      seeRarest: 'Toca para ver la más rara',
      drops: (n: number) =>
        n === 1
          ? '¡Una criatura salvaje te ha seguido!'
          : `¡${n} criaturas salvajes te han seguido!`,
      fight: 'Toca para enfrentarte a ella',
      canEvolve: (name: string) => `¡${name} está lista para evolucionar!`,
      openSheet: 'Toca para abrir su ficha',
      rewards: (n: number) =>
        n === 1 ? '¡Te espera una recompensa!' : `¡Te esperan ${n} recompensas!`,
      seeQuests: 'Toca para ver tus búsquedas',
      sieges: (n: number) => (n === 1 ? 'Te espera un asedio.' : `${n} asedios por jugar.`),
      launch: 'Toca para lanzarlo',
      restUsed: (weeks: string) => `Tu racha de ${weeks} aguanta: semana de descanso usada.`,
      streakAtRisk: (n: number) =>
        n === 1
          ? '¡Solo una salida más esta semana para mantener tu racha!'
          : `¡${n} salidas más esta semana para mantener tu racha!`,
      goRun: 'Toca para correr',
      waking: 'El campamento despierta…',
      pickActive: 'Elige una criatura activa para salir a correr.',
      seeCreatures: 'Toca para ver tus criaturas',
      firstRun: (name: string) => `${name} crece con cada metro que corres. ¿Vamos?`,
      firstRunHint: 'Toca para tu primera salida',
      resting: (name: string, bonus: number) =>
        `${name} se recupera. Próxima salida: +${bonus} % de XP.`,
      maxed: (name: string) => `${name} está en plena forma.`,
      toNextLevel: (distance: string, level: number) =>
        `Faltan ${distance} para el nivel ${level}.`,
    },
    panel: {
      firstTitle: 'Tu primera salida',
      xpPerMeter: (name: string) => `${name} gana 1 XP por metro corrido.`,
      xpPerMeterGeneric: 'Tu criatura activa gana 1 XP por metro corrido.',
      dropFrom1km: 'Una criatura salvaje puede seguirte a partir de 1 km.',
      protected: (weeks: string) =>
        `Racha de ${weeks} protegida: tienes una semana de descanso en reserva.`,
      keepStreak: (n: number, weeks: string) =>
        `${n === 1 ? '1 salida más' : `${n} salidas más`} para mantener tu racha de ${weeks}.`,
      startStreak: (n: number) =>
        n === 1
          ? '1 salida más esta semana inicia una racha: más encuentros.'
          : `${n} salidas esta semana inician una racha: más encuentros.`,
      nextLevel: (name: string, level: number, distance: string) =>
        `${name}: nivel ${level} en ${distance}.`,
      restBonus: (bonus: number) => `Bonus de descanso: +${bonus} % de XP.`,
      quests: (n: number) =>
        n === 1 ? '1 búsqueda avanza al correr.' : `${n} búsquedas avanzan al correr.`,
      progress: 'Cada metro corrido hace progresar a tu equipo.',
      title: 'Próxima salida',
      runLabel: 'Correr: empezar una salida',
      run: 'Correr',
    },
    weeks: (n: string, plural: boolean) => (plural ? `${n} semanas` : '1 semana'),
    questsLabel: (n: string, plural: boolean) =>
      plural ? `Búsquedas, ${n} recompensas por recoger` : 'Búsquedas, 1 recompensa por recoger',
    streak: {
      of: (weeks: string) => `Racha de ${weeks}`,
      none: 'Ninguna racha en curso',
      done: (base: string) => `${base}, semana validada`,
      rest: (base: string) => `${base}, semana de descanso en reserva`,
      missing: (base: string, n: number) =>
        n === 1
          ? `${base}, 1 salida pendiente esta semana`
          : `${base}, ${n} salidas pendientes esta semana`,
    },
    homeXp: (xp: string) => `${xp} XP ganados hoy sin correr.`,
    runXpExample: (xp: string) => `Corriendo: 1 XP por metro, o sea ${xp} XP por 5 km.`,
    importInvite: {
      title: '¿Ya corres con reloj?',
      body: `Importa tus salidas de los últimos ${IMPORT_DAYS} días desde Strava, Apple Salud o Health Connect: cuentan enseguida para tus criaturas.`,
      action: 'Importar mis salidas',
    },
    scene: {
      wild: 'Una criatura salvaje te ha seguido: ver el encuentro',
      openSheet: 'Abre su ficha',
      active: (name: string, level: number) => `${name}, nivel ${level}, criatura activa`,
    },
    loading: 'Cargando campamento',
    quick: {
      quests: 'Búsquedas',
      drops: 'Encuentros',
      dropsLabel: (n: number) => (n > 0 ? `Encuentros, ${n} pendientes` : 'Encuentros'),
      streak: 'Racha',
      crew: 'Grupo',
      crewLabel: 'Grupo y jefe de la semana',
    },
    interrupted: 'Se ha encontrado una salida interrumpida.',
    resumeOrSave: 'Reanudarla o guardarla',
  },
});
