import { Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { type MailMessage, Mailer } from './mailer.js';

export class SmtpMailer extends Mailer {
  private readonly transporter: Transporter;

  constructor(
    smtpUrl: string,
    private readonly from: string,
  ) {
    super();
    this.transporter = nodemailer.createTransport(smtpUrl);
  }

  async send(message: MailMessage): Promise<void> {
    await this.transporter.sendMail({ from: this.from, ...message });
  }
}

/**
 * Développement uniquement (interdit en staging et production par la
 * validation de configuration) : écrit l'e-mail dans les logs, liens compris.
 */
export class LogMailer extends Mailer {
  private readonly logger = new Logger('Mail');

  send(message: MailMessage): Promise<void> {
    this.logger.log(`À ${message.to} — ${message.subject}\n${message.text}`);
    return Promise.resolve();
  }
}

/** Tests : conserve les e-mails pour que le test puisse les lire. */
export class InMemoryMailer extends Mailer {
  readonly sent: MailMessage[] = [];

  send(message: MailMessage): Promise<void> {
    this.sent.push(message);
    return Promise.resolve();
  }

  lastTo(to: string): MailMessage | undefined {
    return this.sent.findLast((message) => message.to === to);
  }
}
