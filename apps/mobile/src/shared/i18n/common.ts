import { defineMessages } from './messages';

/** Textes partagés par plusieurs fonctionnalités (actions, états, erreurs génériques). */
export const commonMessages = defineMessages({
  fr: {
    retry: 'Réessayer',
    cancel: 'Annuler',
    save: 'Enregistrer',
    close: 'Fermer',
    /** « Libellé : valeur » (espace avant les deux-points en français seulement). */
    labelled: (label: string, value: string) => `${label} : ${value}`,
    on: 'Oui',
    off: 'Non',
    loadingProfile: 'Chargement du profil',
    resourceHint: 'Explique à quoi sert cette ressource',
    errors: {
      unexpected: 'Une erreur inattendue est survenue.',
      network: 'Pas de connexion au serveur. Vérifiez votre réseau.',
      rateLimited: 'Trop de tentatives. Réessayez dans une minute.',
      server: 'Le service rencontre un problème. Réessayez plus tard.',
      refused: 'Action impossible pour le moment.',
    },
  },
  en: {
    retry: 'Try again',
    cancel: 'Cancel',
    save: 'Save',
    close: 'Close',
    labelled: (label: string, value: string) => `${label}: ${value}`,
    on: 'On',
    off: 'Off',
    loadingProfile: 'Loading profile',
    resourceHint: 'Explains what this resource is for',
    errors: {
      unexpected: 'Something went wrong.',
      network: 'No connection to the server. Check your network.',
      rateLimited: 'Too many attempts. Try again in a minute.',
      server: 'The service is having trouble. Try again later.',
      refused: 'This isn’t possible right now.',
    },
  },
  es: {
    retry: 'Reintentar',
    cancel: 'Cancelar',
    save: 'Guardar',
    close: 'Cerrar',
    labelled: (label: string, value: string) => `${label}: ${value}`,
    on: 'Sí',
    off: 'No',
    loadingProfile: 'Cargando perfil',
    resourceHint: 'Explica para qué sirve este recurso',
    errors: {
      unexpected: 'Se ha producido un error inesperado.',
      network: 'Sin conexión con el servidor. Comprueba tu red.',
      rateLimited: 'Demasiados intentos. Vuelve a intentarlo en un minuto.',
      server: 'El servicio tiene un problema. Inténtalo más tarde.',
      refused: 'Esta acción no es posible por ahora.',
    },
  },
});
