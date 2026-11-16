import { Global, Module } from '@nestjs/common';
import { ENV, type Env } from '../../config/env.js';
import { PushSender } from './push-sender.js';
import { ExpoPushSender, InMemoryPushSender, LogPushSender } from './push-senders.js';

@Global()
@Module({
  providers: [
    {
      provide: PushSender,
      inject: [ENV],
      useFactory: (env: Env): PushSender => {
        switch (env.PUSH_TRANSPORT) {
          case 'expo':
            return new ExpoPushSender(env.EXPO_ACCESS_TOKEN);
          case 'log':
            return new LogPushSender();
          case 'memory':
            return new InMemoryPushSender();
        }
      },
    },
  ],
  exports: [PushSender],
})
export class PushModule {}
