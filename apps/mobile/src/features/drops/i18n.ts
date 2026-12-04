import { defineMessages } from '../../shared/i18n/messages';

export const dropMessages = defineMessages({
  fr: {
    reason: {
      terrain: (terrain: string) => `Repérée sur votre parcours : ${terrain}`,
      group: 'Attirée par votre sortie de groupe',
      elevation: (meters: number) => `Attirée par vos ${meters} m de dénivelé`,
      distance: 'Attirée par votre longue distance',
      linear: 'Attirée par votre sortie en ligne',
      pace: 'Attirée par votre allure',
    },
    tooShort: (min: string, missing: string) =>
      `Une créature peut vous suivre dès ${min} : il manquait ${missing}.`,
    maxRolls:
      'Pas de rencontre cette fois, malgré une belle distance. Changez de décor à la prochaine sortie !',
    nextRoll: (next: string, chances: number, missing: string) =>
      `Pas de rencontre cette fois. À ${next}, vous aurez ${chances} chances : il manquait ${missing}.`,
    errors: {
      CREATURE_TEAM_FULL: 'Votre équipe est complète : gardez-la en réserve ou libérez une place.',
      CREATURE_RESERVE_FULL: 'Votre réserve est pleine.',
      DROP_ALREADY_RESOLVED: 'Cette rencontre est déjà résolue.',
      DROP_NOT_CAPTURED: 'Capturez d’abord cette créature en l’affrontant.',
      BATTLE_NO_ACTIVE_CREATURE: 'Choisissez une créature active pour combattre.',
    },
    closed: {
      kept: (name: string) => `${name} a rejoint vos créatures.`,
      released: (name: string) => `${name} a été relâché.`,
      fled: (name: string) => `${name} s’est enfui.`,
    },
    releaseTitle: (name: string) => `Relâcher ${name} ?`,
    releaseBody: 'Vous ne pourrez plus le récupérer.',
    release: 'Relâcher',
    hiddenLabel: 'Rencontre : une créature sauvage, encore inconnue',
    label: (details: string) => `Rencontre : ${details}`,
    captured: 'Capturé ! Où le placer ?',
    followed: 'Une créature sauvage vous a suivi !',
    unknown: 'Créature inconnue',
    addToTeam: 'Ajouter à l’équipe',
    keepInReserve: 'Garder en réserve',
    captureHint:
      'Affaiblissez-la avec votre créature active pour la capturer : plus elle est fatiguée, plus la capture a de chances de réussir.',
    resume: 'Reprendre le combat',
    fight: 'Affronter',
    pending: (n: number) => (n > 1 ? `${n} rencontres en attente` : 'Rencontre en attente'),
    noRush: 'Elles vous attendent : rien ne presse, la plus rare d’abord.',
    fold: 'Replier',
    showOthers: (n: number) => (n > 1 ? `Voir les ${n} autres` : 'Voir l’autre'),
  },
  en: {
    reason: {
      terrain: (terrain: string) => `Spotted along your route: ${terrain}`,
      group: 'Drawn by your group run',
      elevation: (meters: number) => `Drawn by your ${meters} m of elevation gain`,
      distance: 'Drawn by your long distance',
      linear: 'Drawn by your point-to-point run',
      pace: 'Drawn by your pace',
    },
    tooShort: (min: string, missing: string) =>
      `A creature can follow you from ${min}: you were ${missing} short.`,
    maxRolls:
      'No encounter this time, despite a great distance. Try a new setting on your next run!',
    nextRoll: (next: string, chances: number, missing: string) =>
      `No encounter this time. At ${next}, you’ll get ${chances} chances: you were ${missing} short.`,
    errors: {
      CREATURE_TEAM_FULL: 'Your team is full: keep it in the reserve or free up a spot.',
      CREATURE_RESERVE_FULL: 'Your reserve is full.',
      DROP_ALREADY_RESOLVED: 'This encounter is already settled.',
      DROP_NOT_CAPTURED: 'Fight this creature to capture it first.',
      BATTLE_NO_ACTIVE_CREATURE: 'Pick an active creature to fight.',
    },
    closed: {
      kept: (name: string) => `${name} has joined your creatures.`,
      released: (name: string) => `${name} was released.`,
      fled: (name: string) => `${name} ran away.`,
    },
    releaseTitle: (name: string) => `Release ${name}?`,
    releaseBody: 'You won’t be able to get it back.',
    release: 'Release',
    hiddenLabel: 'Encounter: a wild creature, still unknown',
    label: (details: string) => `Encounter: ${details}`,
    captured: 'Captured! Where should it go?',
    followed: 'A wild creature followed you!',
    unknown: 'Unknown creature',
    addToTeam: 'Add to team',
    keepInReserve: 'Keep in reserve',
    captureHint:
      'Weaken it with your active creature to capture it: the more tired it is, the better the odds.',
    resume: 'Resume the battle',
    fight: 'Fight',
    pending: (n: number) => (n === 1 ? 'Pending encounter' : `${n} pending encounters`),
    noRush: 'They’ll wait for you: no rush, rarest first.',
    fold: 'Collapse',
    showOthers: (n: number) => (n > 1 ? `Show the ${n} others` : 'Show the other one'),
  },
  es: {
    reason: {
      terrain: (terrain: string) => `Vista en tu recorrido: ${terrain}`,
      group: 'Atraída por tu salida en grupo',
      elevation: (meters: number) => `Atraída por tus ${meters} m de desnivel`,
      distance: 'Atraída por tu larga distancia',
      linear: 'Atraída por tu salida en línea',
      pace: 'Atraída por tu ritmo',
    },
    tooShort: (min: string, missing: string) =>
      `Una criatura puede seguirte a partir de ${min}: te faltaron ${missing}.`,
    maxRolls:
      'Sin encuentro esta vez, a pesar de una buena distancia. ¡Cambia de paisaje en la próxima salida!',
    nextRoll: (next: string, chances: number, missing: string) =>
      `Sin encuentro esta vez. A los ${next}, tendrás ${chances} oportunidades: te faltaron ${missing}.`,
    errors: {
      CREATURE_TEAM_FULL: 'Tu equipo está completo: guárdala en la reserva o libera un hueco.',
      CREATURE_RESERVE_FULL: 'Tu reserva está llena.',
      DROP_ALREADY_RESOLVED: 'Este encuentro ya está resuelto.',
      DROP_NOT_CAPTURED: 'Primero enfréntate a esta criatura para capturarla.',
      BATTLE_NO_ACTIVE_CREATURE: 'Elige una criatura activa para combatir.',
    },
    closed: {
      kept: (name: string) => `${name} se ha unido a tus criaturas.`,
      released: (name: string) => `${name} ha sido liberada.`,
      fled: (name: string) => `${name} ha huido.`,
    },
    releaseTitle: (name: string) => `¿Liberar a ${name}?`,
    releaseBody: 'No podrás recuperarla.',
    release: 'Liberar',
    hiddenLabel: 'Encuentro: una criatura salvaje, aún desconocida',
    label: (details: string) => `Encuentro: ${details}`,
    captured: '¡Capturada! ¿Dónde la colocas?',
    followed: '¡Una criatura salvaje te ha seguido!',
    unknown: 'Criatura desconocida',
    addToTeam: 'Añadir al equipo',
    keepInReserve: 'Guardar en la reserva',
    captureHint:
      'Debilítala con tu criatura activa para capturarla: cuanto más cansada esté, más probable es la captura.',
    resume: 'Reanudar el combate',
    fight: 'Enfrentarse',
    pending: (n: number) => (n === 1 ? 'Encuentro pendiente' : `${n} encuentros pendientes`),
    noRush: 'Te esperan: sin prisa, primero la más rara.',
    fold: 'Plegar',
    showOthers: (n: number) => (n > 1 ? `Ver los otros ${n}` : 'Ver el otro'),
  },
});
