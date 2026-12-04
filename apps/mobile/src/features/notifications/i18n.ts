import type { NotificationCategory } from '@runmon/contracts';
import { defineMessages } from '@/shared/i18n/messages';

type Categories = Record<NotificationCategory, { label: string; detail: string }>;

/** Ce que chaque catégorie notifie (notices de l'API, `notifications/domain/notices.ts`). */
export const notificationMessages = defineMessages({
  fr: {
    title: 'Notifications',
    loading: 'Chargement des notifications',
    blocked:
      'Les notifications de RunMon sont coupées sur ce téléphone : rien n’arrivera tant qu’elles le restent.',
    openSettings: 'Ouvrir les réglages',
    /** Canal Android, visible dans les réglages du système. */
    channel: 'Jeu',
    categories: {
      battles: {
        label: 'Duels et défis',
        detail: 'Votre défense affrontée en duel, un défi d’un membre de l’équipe.',
      },
      territory: { label: 'Territoire', detail: 'Zone perdue, siège repoussé, garnison entamée.' },
      crew: { label: 'Équipe', detail: 'Boss de la semaine vaincu, exclusion de l’équipe.' },
      imports: { label: 'Imports Strava', detail: 'Une sortie Strava vient d’être importée.' },
      reminders: { label: 'Rappels', detail: 'Série en danger, créature reposée.' },
    } satisfies Categories,
  },
  en: {
    title: 'Notifications',
    loading: 'Loading notifications',
    blocked:
      'RunMon notifications are turned off on this phone: nothing will arrive while they stay off.',
    openSettings: 'Open settings',
    channel: 'Game',
    categories: {
      battles: {
        label: 'Duels and challenges',
        detail: 'Your defence fought in a duel, a challenge from a crew member.',
      },
      territory: { label: 'Territory', detail: 'Zone lost, siege repelled, garrison weakened.' },
      crew: { label: 'Crew', detail: 'Weekly boss defeated, removal from the crew.' },
      imports: { label: 'Strava imports', detail: 'A Strava run has just been imported.' },
      reminders: { label: 'Reminders', detail: 'Streak at risk, creature rested.' },
    },
  },
  es: {
    title: 'Notificaciones',
    loading: 'Cargando notificaciones',
    blocked:
      'Las notificaciones de RunMon están desactivadas en este teléfono: no llegará nada mientras sigan así.',
    openSettings: 'Abrir ajustes',
    channel: 'Juego',
    categories: {
      battles: {
        label: 'Duelos y desafíos',
        detail: 'Tu defensa enfrentada en un duelo, un desafío de un miembro del grupo.',
      },
      territory: {
        label: 'Territorio',
        detail: 'Zona perdida, asedio rechazado, guarnición debilitada.',
      },
      crew: { label: 'Grupo', detail: 'Jefe de la semana derrotado, expulsión del grupo.' },
      imports: {
        label: 'Importaciones de Strava',
        detail: 'Se acaba de importar una salida de Strava.',
      },
      reminders: { label: 'Recordatorios', detail: 'Racha en peligro, criatura descansada.' },
    },
  },
});
