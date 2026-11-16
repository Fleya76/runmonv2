import type { PushData } from '@runmon/contracts';

export interface PushMessage {
  /** Jeton Expo de l'appareil. */
  to: string;
  title: string;
  body: string;
  data: PushData;
}

/** Résultat de l'envoi d'un message, dans l'ordre des messages envoyés. */
export type PushTicket =
  | { ok: true }
  | {
      ok: false;
      error: string;
      /** L'appareil n'accepte plus de notifications (application désinstallée…). */
      deviceGone: boolean;
    };

/**
 * Envoi de notifications push. Classe abstraite pour servir de jeton
 * d'injection Nest ; l'implémentation est choisie par `PUSH_TRANSPORT`.
 * Rejette la promesse si le service est injoignable : le répartiteur réessaiera.
 */
export abstract class PushSender {
  abstract send(messages: readonly PushMessage[]): Promise<PushTicket[]>;
}
