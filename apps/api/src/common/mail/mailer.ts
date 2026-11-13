export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/**
 * Envoi d'e-mails. Classe abstraite pour servir de jeton d'injection Nest ;
 * l'implémentation est choisie par `MAIL_TRANSPORT`.
 */
export abstract class Mailer {
  abstract send(message: MailMessage): Promise<void>;
}
