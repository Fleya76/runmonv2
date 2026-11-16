import { Logger } from '@nestjs/common';
import { z } from 'zod';
import { type PushMessage, PushSender, type PushTicket } from './push-sender.js';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
/** Expo accepte au plus 100 messages par requête. */
const EXPO_BATCH = 100;
const TIMEOUT_MS = 10_000;

const expoResponseSchema = z.object({
  data: z.array(
    z.union([
      z.object({ status: z.literal('ok') }),
      z.object({
        status: z.literal('error'),
        message: z.string().optional(),
        details: z.object({ error: z.string().optional() }).optional(),
      }),
    ]),
  ),
});

/**
 * Service de notifications d'Expo, qui relaie vers APNs (iOS) et FCM (Android).
 * `accessToken` : facultatif, exigé seulement si le projet Expo active la
 * « sécurité renforcée des notifications push ».
 */
export class ExpoPushSender extends PushSender {
  constructor(
    private readonly accessToken: string | undefined,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    super();
  }

  async send(messages: readonly PushMessage[]): Promise<PushTicket[]> {
    const tickets: PushTicket[] = [];
    for (let i = 0; i < messages.length; i += EXPO_BATCH) {
      tickets.push(...(await this.sendBatch(messages.slice(i, i + EXPO_BATCH))));
    }
    return tickets;
  }

  private async sendBatch(messages: readonly PushMessage[]): Promise<PushTicket[]> {
    const response = await this.fetchFn(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        ...(this.accessToken ? { authorization: `Bearer ${this.accessToken}` } : {}),
      },
      body: JSON.stringify(messages.map((message) => ({ ...message, sound: 'default' }))),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Expo push : HTTP ${response.status}`);
    const parsed = expoResponseSchema.safeParse(await response.json());
    if (!parsed.success || parsed.data.data.length !== messages.length) {
      throw new Error('Expo push : réponse inattendue');
    }
    return parsed.data.data.map((ticket): PushTicket => {
      if (ticket.status === 'ok') return { ok: true };
      const error = ticket.details?.error ?? ticket.message ?? 'inconnue';
      return { ok: false, error, deviceGone: error === 'DeviceNotRegistered' };
    });
  }
}

/**
 * Développement uniquement (interdit en staging et production par la
 * validation de configuration) : écrit la notification dans les logs.
 */
export class LogPushSender extends PushSender {
  private readonly logger = new Logger('Push');

  send(messages: readonly PushMessage[]): Promise<PushTicket[]> {
    for (const message of messages) {
      // Le jeton identifie un appareil : on ne l'écrit pas dans les logs.
      this.logger.log(`${message.title} — ${message.body} (${message.data.url ?? 'sans lien'})`);
    }
    return Promise.resolve(messages.map(() => ({ ok: true }) as const));
  }
}

/** Tests : conserve les messages ; un jeton listé dans `gone` répond `DeviceNotRegistered`. */
export class InMemoryPushSender extends PushSender {
  readonly sent: PushMessage[] = [];
  readonly gone = new Set<string>();
  /** Fait échouer le prochain envoi, comme un service injoignable. */
  failNext = false;

  send(messages: readonly PushMessage[]): Promise<PushTicket[]> {
    if (this.failNext) {
      this.failNext = false;
      return Promise.reject(new Error('Service de notifications injoignable'));
    }
    return Promise.resolve(
      messages.map((message): PushTicket => {
        if (this.gone.has(message.to)) {
          return { ok: false, error: 'DeviceNotRegistered', deviceGone: true };
        }
        this.sent.push(message);
        return { ok: true };
      }),
    );
  }

  to(token: string): PushMessage[] {
    return this.sent.filter((message) => message.to === token);
  }
}
