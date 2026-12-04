import { defineMessages } from '../../shared/i18n/messages';

export const seasonMessages = defineMessages({
  fr: {
    lastDay: 'dernier jour',
    daysLeft: (days: number) => `encore ${days} jours`,
    legendary: 'Légendaire',
    claimed: (name: string) => `${name} a rejoint vos créatures.`,
    done: (name: string) => `Quête terminée : ${name} vous attend.`,
    progress: (name: string, points: number, target: number) =>
      `${name} : ${points} / ${target} points. 1 point par km couru, 2 par duel ou assaut gagné.`,
    lastClaimed: (division: string) =>
      `Saison précédente : division ${division}, récompense reçue.`,
    lastToClaim: (division: string, foulees: number) =>
      `Saison précédente terminée en division ${division} : ${foulees} Foulées à prendre.`,
    reset: (start: string, example: string, after: string) =>
      `À chaque nouvelle saison, votre cote se rapproche de ${start} pts : ${example} pts deviennent ${after} pts. Les meilleurs repartent devant, sans être hors d’atteinte.`,
    loading: 'Chargement de la saison',
    title: 'Saison en cours',
    questLabel: (points: number, target: number) =>
      `Quête du légendaire : ${points} sur ${target} points`,
    claimLegendary: 'Recevoir le légendaire',
    claimReward: (foulees: number) => `Prendre ${foulees} Foulées`,
  },
  en: {
    lastDay: 'last day',
    daysLeft: (days: number) => `${days} days left`,
    legendary: 'Legendary',
    claimed: (name: string) => `${name} has joined your creatures.`,
    done: (name: string) => `Quest complete: ${name} is waiting for you.`,
    progress: (name: string, points: number, target: number) =>
      `${name}: ${points} / ${target} points. 1 point per km run, 2 per duel or assault won.`,
    lastClaimed: (division: string) => `Last season: ${division} division, reward received.`,
    lastToClaim: (division: string, foulees: number) =>
      `Last season ended in the ${division} division: ${foulees} Strides to collect.`,
    reset: (start: string, example: string, after: string) =>
      `Each new season, your rating moves closer to ${start} pts: ${example} pts become ${after} pts. The best start ahead, but not out of reach.`,
    loading: 'Loading season',
    title: 'Current season',
    questLabel: (points: number, target: number) =>
      `Legendary quest: ${points} of ${target} points`,
    claimLegendary: 'Receive the legendary',
    claimReward: (foulees: number) => `Collect ${foulees} Strides`,
  },
  es: {
    lastDay: 'último día',
    daysLeft: (days: number) => `quedan ${days} días`,
    legendary: 'Legendario',
    claimed: (name: string) => `${name} se ha unido a tus criaturas.`,
    done: (name: string) => `Búsqueda completada: ${name} te espera.`,
    progress: (name: string, points: number, target: number) =>
      `${name}: ${points} / ${target} puntos. 1 punto por km corrido, 2 por duelo o asalto ganado.`,
    lastClaimed: (division: string) =>
      `Temporada anterior: división ${division}, recompensa recibida.`,
    lastToClaim: (division: string, foulees: number) =>
      `Temporada anterior terminada en división ${division}: ${foulees} Zancadas por recoger.`,
    reset: (start: string, example: string, after: string) =>
      `En cada nueva temporada, tu puntuación se acerca a ${start} pts: ${example} pts pasan a ${after} pts. Los mejores salen por delante, pero no fuera de alcance.`,
    loading: 'Cargando temporada',
    title: 'Temporada actual',
    questLabel: (points: number, target: number) =>
      `Búsqueda del legendario: ${points} de ${target} puntos`,
    claimLegendary: 'Recibir el legendario',
    claimReward: (foulees: number) => `Recoger ${foulees} Zancadas`,
  },
});
