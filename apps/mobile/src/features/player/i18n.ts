import type { StarterId } from '@runmon/game-core';
import { defineMessages } from '@/shared/i18n/messages';

export const playerMessages = defineMessages({
  fr: {
    picker: {
      title: 'Choisissez votre premier compagnon',
      welcome: (name: string) =>
        `Bienvenue, ${name}. Il grandit à chaque mètre ; d’autres créatures vous suivront en chemin.`,
      pitch: {
        flamorce:
          'Une salamandre au tempérament de feu. Forte en attaque : les sorties vallonnées la rendent redoutable.',
        aquajet:
          'Un jeune castor bâtisseur, solide en défense. Il récompense la régularité : sortez souvent, il tiendra bon.',
        florace:
          'Un hérisson des sous-bois, plein d’endurance. Chaque kilomètre le rend plus résistant, surtout en trail.',
      } satisfies Record<StarterId, string>,
      optionLabel: (name: string, type: string) => `${name}, type ${type}`,
      strength: (name: string, fedBy: string) => `Atout : ${name} · ${fedBy}`,
      animal: (animal: string) => `Animal réel : ${animal}`,
      confirmTitle: (name: string) => `Partir avec ${name} ?`,
      confirmBody:
        'Votre premier compagnon ne pourra pas être changé. Vous capturerez d’autres créatures en courant.',
      thinkAgain: 'Réfléchir encore',
      choose: (name: string) => `Choisir ${name}`,
      go: (name: string) => `Partir avec ${name}`,
      alreadyChosen: 'Votre compagnon est déjà choisi.',
    },
    reveal: {
      joins: (name: string) => `${name} vous rejoint !`,
      body: (name: string) =>
        `Chaque mètre de votre première sortie fera grandir ${name}. Dès 1 km, une créature sauvage peut vous suivre.`,
    },
    enterCamp: 'Découvrir le camp',
    hud: {
      profile: (name: string) => `Profil de ${name}`,
      foulees: (count: string) => `${count} Foulées`,
      essences: (count: string) => `${count} Essences`,
      fouleesTitle: 'Foulées',
      fouleesHelp:
        'La monnaie du jeu. Courses, duels et quêtes en rapportent. Elles servent à acheter les Essences qui manquent pour faire évoluer une créature.',
      essencesTitle: 'Essences',
      essencesHelp:
        'Chaque km couru avec une créature active rapporte une Essence de son type. Elles remplacent la condition de course d’une évolution, jamais le niveau.',
    },
    summary: {
      runs: 'Sorties',
      covered: 'Parcourus',
      activeWeeks: (n: number) => (n > 1 ? 'Semaines actives' : 'Semaine active'),
      foulees: 'Foulées',
      homeXp: 'XP du jour, sans courir',
      restBanked:
        'Semaine de repos en réserve : la prochaine semaine sans sortie ne cassera pas votre série.',
      restHint:
        'Toutes les 4 semaines actives, vous gagnez une semaine de repos qui protège votre série.',
      yourEssences: 'Vos Essences',
      essencesOfType: (count: string, type: string) => `${count} Essences ${type}`,
    },
    profile: {
      runner: 'Coureur',
      runLog: 'Journal des sorties',
      signOut: 'Se déconnecter',
      language: 'Langue',
      deviceLanguage: 'Langue de l’appareil',
    },
    analytics: {
      question: 'Aider RunMon à s’améliorer ?',
      explanation:
        'RunMon note seulement les jours où vous ouvrez l’app, pour savoir si le jeu donne envie de revenir. Ni position, ni sortie, ni revente. Modifiable à tout moment dans le profil.',
      yes: 'Oui',
      no: 'Non merci',
      toggle: 'Mesure de rétention',
    },
  },
  en: {
    picker: {
      title: 'Choose your first companion',
      welcome: (name: string) =>
        `Welcome, ${name}. It grows with every metre; other creatures will follow you along the way.`,
      pitch: {
        flamorce:
          'A salamander with a fiery temper. Strong in attack: hilly runs make it formidable.',
        aquajet:
          'A young builder beaver, solid in defence. It rewards consistency: run often and it will hold firm.',
        florace:
          'A woodland hedgehog full of stamina. Every kilometre makes it tougher, especially on trails.',
      },
      optionLabel: (name: string, type: string) => `${name}, ${type} type`,
      strength: (name: string, fedBy: string) => `Strength: ${name} · ${fedBy}`,
      animal: (animal: string) => `Real animal: ${animal}`,
      confirmTitle: (name: string) => `Set off with ${name}?`,
      confirmBody:
        'Your first companion can’t be changed. You’ll capture other creatures as you run.',
      thinkAgain: 'Think again',
      choose: (name: string) => `Choose ${name}`,
      go: (name: string) => `Set off with ${name}`,
      alreadyChosen: 'Your companion is already chosen.',
    },
    reveal: {
      joins: (name: string) => `${name} joins you!`,
      body: (name: string) =>
        `Every metre of your first run will help ${name} grow. From 1 km, a wild creature may follow you.`,
    },
    enterCamp: 'Discover the camp',
    hud: {
      profile: (name: string) => `${name}’s profile`,
      foulees: (count: string) => `${count} Strides`,
      essences: (count: string) => `${count} Essences`,
      fouleesTitle: 'Strides',
      fouleesHelp:
        'The game’s currency. Runs, duels and quests earn them. They buy the Essences you’re missing to evolve a creature.',
      essencesTitle: 'Essences',
      essencesHelp:
        'Every km run with an active creature earns an Essence of its type. They replace an evolution’s run condition, never its level.',
    },
    summary: {
      runs: 'Runs',
      covered: 'Covered',
      activeWeeks: (n: number) => (n === 1 ? 'Active week' : 'Active weeks'),
      foulees: 'Strides',
      homeXp: 'Today’s XP without running',
      restBanked: 'Rest week banked: your next week without a run won’t break your streak.',
      restHint: 'Every 4 active weeks, you earn a rest week that protects your streak.',
      yourEssences: 'Your Essences',
      essencesOfType: (count: string, type: string) => `${count} ${type} Essences`,
    },
    profile: {
      runner: 'Runner',
      runLog: 'Run log',
      signOut: 'Sign out',
      language: 'Language',
      deviceLanguage: 'Device language',
    },
    analytics: {
      question: 'Help improve RunMon?',
      explanation:
        'RunMon only records the days you open the app, to know whether the game makes you want to come back. No location, no runs, never sold. You can change this anytime in your profile.',
      yes: 'Yes',
      no: 'No thanks',
      toggle: 'Retention tracking',
    },
  },
  es: {
    picker: {
      title: 'Elige tu primer compañero',
      welcome: (name: string) =>
        `Te damos la bienvenida, ${name}. Crece con cada metro; otras criaturas te seguirán por el camino.`,
      pitch: {
        flamorce:
          'Una salamandra de carácter ardiente. Fuerte en ataque: las salidas con cuestas la vuelven temible.',
        aquajet:
          'Un joven castor constructor, sólido en defensa. Premia la regularidad: sal a menudo y aguantará.',
        florace:
          'Un erizo del sotobosque, lleno de resistencia. Cada kilómetro lo hace más fuerte, sobre todo en senderos.',
      },
      optionLabel: (name: string, type: string) => `${name}, tipo ${type}`,
      strength: (name: string, fedBy: string) => `Punto fuerte: ${name} · ${fedBy}`,
      animal: (animal: string) => `Animal real: ${animal}`,
      confirmTitle: (name: string) => `¿Partir con ${name}?`,
      confirmBody:
        'Tu primer compañero no se podrá cambiar. Capturarás otras criaturas mientras corres.',
      thinkAgain: 'Pensarlo mejor',
      choose: (name: string) => `Elegir a ${name}`,
      go: (name: string) => `Partir con ${name}`,
      alreadyChosen: 'Tu compañero ya está elegido.',
    },
    reveal: {
      joins: (name: string) => `¡${name} se une a ti!`,
      body: (name: string) =>
        `Cada metro de tu primera salida hará crecer a ${name}. A partir de 1 km, una criatura salvaje puede seguirte.`,
    },
    enterCamp: 'Descubrir el campamento',
    hud: {
      profile: (name: string) => `Perfil de ${name}`,
      foulees: (count: string) => `${count} Zancadas`,
      essences: (count: string) => `${count} Esencias`,
      fouleesTitle: 'Zancadas',
      fouleesHelp:
        'La moneda del juego. Las carreras, los duelos y las búsquedas las dan. Sirven para comprar las Esencias que faltan para hacer evolucionar a una criatura.',
      essencesTitle: 'Esencias',
      essencesHelp:
        'Cada km corrido con una criatura activa da una Esencia de su tipo. Sustituyen la condición de carrera de una evolución, nunca el nivel.',
    },
    summary: {
      runs: 'Salidas',
      covered: 'Recorridos',
      activeWeeks: (n: number) => (n === 1 ? 'Semana activa' : 'Semanas activas'),
      foulees: 'Zancadas',
      homeXp: 'XP de hoy sin correr',
      restBanked:
        'Semana de descanso en reserva: la próxima semana sin salidas no romperá tu racha.',
      restHint: 'Cada 4 semanas activas ganas una semana de descanso que protege tu racha.',
      yourEssences: 'Tus Esencias',
      essencesOfType: (count: string, type: string) => `${count} Esencias de ${type}`,
    },
    profile: {
      runner: 'Corredor',
      runLog: 'Registro de salidas',
      signOut: 'Cerrar sesión',
      language: 'Idioma',
      deviceLanguage: 'Idioma del dispositivo',
    },
    analytics: {
      question: '¿Ayudar a mejorar RunMon?',
      explanation:
        'RunMon solo registra los días en que abres la app, para saber si el juego da ganas de volver. Ni ubicación, ni salidas, ni venta de datos. Puedes cambiarlo en cualquier momento en el perfil.',
      yes: 'Sí',
      no: 'No, gracias',
      toggle: 'Medición de retención',
    },
  },
});

/** Nom de chaque langue, écrit dans sa propre langue (on la reconnaît sans la lire). */
export const LANGUAGE_NAMES = { fr: 'Français', en: 'English', es: 'Español' } as const;
