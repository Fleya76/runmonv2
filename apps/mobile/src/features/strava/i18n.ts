import { defineMessages } from '../../shared/i18n/messages';

export const stravaMessages = defineMessages({
  fr: {
    today: 'aujourd’hui',
    yesterday: 'hier',
    daysAgo: (days: number) => `il y a ${days} jours`,
    outcome: {
      connected: 'Compte Strava relié : vos sorties des 30 derniers jours arrivent.',
      denied: 'Liaison annulée sur Strava.',
      alreadyLinked: 'Ce compte Strava est déjà relié à un autre joueur.',
      missingScope: 'Autorisez la lecture de vos activités sur Strava pour les importer.',
      expired: 'La demande a expiré : recommencez.',
      error: 'Strava n’a pas répondu. Réessayez dans un instant.',
    },
    notConnected:
      'Reliez Strava : vos courses et marches y arrivent toutes seules, montre comprise.',
    linkedTo: (name: string) => `Relié à ${name}`,
    linked: 'Compte relié',
    importing: (who: string, count: number) =>
      `${who} · ${count > 1 ? `${count} sorties` : '1 sortie'} en cours d’import…`,
    lastSync: (when: string) => ` · dernière synchronisation ${when}`,
    unavailable: 'Strava ne répond pas pour le moment. Réessayez plus tard.',
    nothingNew: 'Rien de nouveau sur Strava.',
    queued: (n: number) =>
      n === 1 ? '1 nouvelle sortie en route.' : `${n} nouvelles sorties en route.`,
    disconnectTitle: 'Délier Strava ?',
    disconnectBody:
      'Vos prochaines sorties Strava ne seront plus importées. Celles déjà importées restent.',
    disconnect: 'Délier',
    sync: 'Synchroniser',
    connect: 'Relier mon compte Strava',
    rules: 'Comme une trace GPX : 30 derniers jours, XP et rencontres, sans capture de territoire.',
  },
  en: {
    today: 'today',
    yesterday: 'yesterday',
    daysAgo: (days: number) => `${days} days ago`,
    outcome: {
      connected: 'Strava account linked: your runs from the last 30 days are on their way.',
      denied: 'Linking cancelled on Strava.',
      alreadyLinked: 'This Strava account is already linked to another player.',
      missingScope: 'Allow Strava to share your activities so they can be imported.',
      expired: 'The request expired: please start again.',
      error: 'Strava didn’t respond. Try again in a moment.',
    },
    notConnected: 'Link Strava: your runs and walks arrive on their own, watch included.',
    linkedTo: (name: string) => `Linked to ${name}`,
    linked: 'Account linked',
    importing: (who: string, count: number) =>
      `${who} · ${count > 1 ? `${count} runs` : '1 run'} importing…`,
    lastSync: (when: string) => ` · last synced ${when}`,
    unavailable: 'Strava isn’t responding right now. Try again later.',
    nothingNew: 'Nothing new on Strava.',
    queued: (n: number) => (n === 1 ? '1 new run on its way.' : `${n} new runs on their way.`),
    disconnectTitle: 'Unlink Strava?',
    disconnectBody:
      'Your next Strava runs will no longer be imported. Those already imported stay.',
    disconnect: 'Unlink',
    sync: 'Sync',
    connect: 'Link my Strava account',
    rules: 'Like a GPX track: last 30 days, XP and encounters, no territory capture.',
  },
  es: {
    today: 'hoy',
    yesterday: 'ayer',
    daysAgo: (days: number) => `hace ${days} días`,
    outcome: {
      connected: 'Cuenta de Strava vinculada: llegan tus salidas de los últimos 30 días.',
      denied: 'Vinculación cancelada en Strava.',
      alreadyLinked: 'Esta cuenta de Strava ya está vinculada a otro jugador.',
      missingScope: 'Autoriza en Strava la lectura de tus actividades para importarlas.',
      expired: 'La solicitud ha caducado: vuelve a empezar.',
      error: 'Strava no ha respondido. Inténtalo de nuevo en un momento.',
    },
    notConnected: 'Vincula Strava: tus carreras y caminatas llegan solas, reloj incluido.',
    linkedTo: (name: string) => `Vinculado a ${name}`,
    linked: 'Cuenta vinculada',
    importing: (who: string, count: number) =>
      `${who} · ${count > 1 ? `${count} salidas` : '1 salida'} importándose…`,
    lastSync: (when: string) => ` · última sincronización ${when}`,
    unavailable: 'Strava no responde en este momento. Inténtalo más tarde.',
    nothingNew: 'Nada nuevo en Strava.',
    queued: (n: number) =>
      n === 1 ? '1 salida nueva en camino.' : `${n} salidas nuevas en camino.`,
    disconnectTitle: '¿Desvincular Strava?',
    disconnectBody:
      'Tus próximas salidas de Strava ya no se importarán. Las ya importadas se quedan.',
    disconnect: 'Desvincular',
    sync: 'Sincronizar',
    connect: 'Vincular mi cuenta de Strava',
    rules: 'Como un track GPX: últimos 30 días, XP y encuentros, sin captura de territorio.',
  },
});
