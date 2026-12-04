import { defineMessages } from '../../shared/i18n/messages';

export const missionMessages = defineMessages({
  fr: {
    reward: (foulees: string, xp: string) => `+${foulees} Foulées · +${xp} XP`,
    chestOpened: 'Coffre ouvert. Le prochain arrive lundi.',
    chestReady: 'Coffre prêt à ouvrir !',
    chestLeft: (left: number) =>
      left > 1
        ? `Encore ${left} missions de la semaine à terminer pour l’ouvrir.`
        : 'Encore 1 mission de la semaine à terminer pour l’ouvrir.',
    yesterday: 'Mission d’hier : à réclamer aujourd’hui.',
    rerollRun: 'Remplacer par une mission sans sortie',
    reroll: 'Remplacer cette mission',
    loading: 'Chargement des quêtes',
    daily: 'Quêtes du jour',
    dailyHint: 'Un bonus, pas une obligation : rien n’est perdu si vous passez.',
    fold: 'Replier',
    showOthers: (n: number) => (n > 1 ? `Voir les ${n} autres quêtes` : 'Voir l’autre quête'),
    foulees: (n: string) => `${n} Foulées`,
    and: ' et ',
    progress: (text: string) => `Avancement : ${text}`,
    rewardLabel: (text: string) => `Récompense : ${text}`,
    received: (text: string) => `Reçu : ${text}`,
    claim: 'Réclamer',
    milestones: (done: number, needed: number) =>
      `${done} missions sur ${needed} pour ouvrir le coffre`,
    weekly: 'Quêtes de la semaine',
    weeklyChest: 'Coffre de la semaine',
    openChest: (foulees: string) => `Ouvrir le coffre (+${foulees} Foulées)`,
    showWeekly: (n: number) =>
      n > 1 ? `Voir les ${n} quêtes de la semaine` : 'Voir l’autre quête de la semaine',
  },
  en: {
    reward: (foulees: string, xp: string) => `+${foulees} Strides · +${xp} XP`,
    chestOpened: 'Chest opened. The next one arrives on Monday.',
    chestReady: 'Chest ready to open!',
    chestLeft: (left: number) =>
      left > 1
        ? `${left} more weekly missions to finish to open it.`
        : '1 more weekly mission to finish to open it.',
    yesterday: 'Yesterday’s mission: claim it today.',
    rerollRun: 'Replace with a mission that needs no run',
    reroll: 'Replace this mission',
    loading: 'Loading quests',
    daily: 'Daily quests',
    dailyHint: 'A bonus, not a chore: nothing is lost if you skip them.',
    fold: 'Collapse',
    showOthers: (n: number) => (n > 1 ? `Show the ${n} other quests` : 'Show the other quest'),
    foulees: (n: string) => `${n} Strides`,
    and: ' and ',
    progress: (text: string) => `Progress: ${text}`,
    rewardLabel: (text: string) => `Reward: ${text}`,
    received: (text: string) => `Received: ${text}`,
    claim: 'Claim',
    milestones: (done: number, needed: number) => `${done} of ${needed} missions to open the chest`,
    weekly: 'Weekly quests',
    weeklyChest: 'Weekly chest',
    openChest: (foulees: string) => `Open the chest (+${foulees} Strides)`,
    showWeekly: (n: number) =>
      n > 1 ? `Show the ${n} weekly quests` : 'Show the other weekly quest',
  },
  es: {
    reward: (foulees: string, xp: string) => `+${foulees} Zancadas · +${xp} XP`,
    chestOpened: 'Cofre abierto. El próximo llega el lunes.',
    chestReady: '¡Cofre listo para abrir!',
    chestLeft: (left: number) =>
      left > 1
        ? `Faltan ${left} misiones de la semana para abrirlo.`
        : 'Falta 1 misión de la semana para abrirlo.',
    yesterday: 'Misión de ayer: reclámala hoy.',
    rerollRun: 'Sustituir por una misión sin salida',
    reroll: 'Sustituir esta misión',
    loading: 'Cargando búsquedas',
    daily: 'Búsquedas del día',
    dailyHint: 'Un extra, no una obligación: no pierdes nada si las saltas.',
    fold: 'Plegar',
    showOthers: (n: number) => (n > 1 ? `Ver las otras ${n} búsquedas` : 'Ver la otra búsqueda'),
    foulees: (n: string) => `${n} Zancadas`,
    and: ' y ',
    progress: (text: string) => `Progreso: ${text}`,
    rewardLabel: (text: string) => `Recompensa: ${text}`,
    received: (text: string) => `Recibido: ${text}`,
    claim: 'Reclamar',
    milestones: (done: number, needed: number) =>
      `${done} de ${needed} misiones para abrir el cofre`,
    weekly: 'Búsquedas de la semana',
    weeklyChest: 'Cofre de la semana',
    openChest: (foulees: string) => `Abrir el cofre (+${foulees} Zancadas)`,
    showWeekly: (n: number) =>
      n > 1 ? `Ver las ${n} búsquedas de la semana` : 'Ver la otra búsqueda de la semana',
  },
});
