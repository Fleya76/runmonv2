import { Global, Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { Mailer } from './mailer.js';
import { InMemoryMailer, LogMailer, SmtpMailer } from './mailers.js';

@Global()
@Module({
  providers: [
    {
      provide: Mailer,
      inject: [ENV],
      useFactory: (env: Env): Mailer => {
        switch (env.MAIL_TRANSPORT) {
          case 'smtp':
            // SMTP_URL est garanti par la validation de configuration.
            return new SmtpMailer(env.SMTP_URL ?? '', env.MAIL_FROM);
          case 'log':
            return new LogMailer();
          case 'memory':
            return new InMemoryMailer();
        }
      },
    },
  ],
  exports: [Mailer],
})
export class MailModule {}
