import { describe, expect, it } from 'vitest';
import type { PushMessage } from './push-sender.js';
import { ExpoPushSender } from './push-senders.js';

function message(n: number): PushMessage {
  return { to: `ExponentPushToken[${n}]`, title: 'T', body: 'B', data: { url: '/zones' } };
}

function fakeFetch(respond: (batch: unknown[]) => Response) {
  const calls: { body: unknown[]; headers: Record<string, string> }[] = [];
  const fn: typeof fetch = (_url, init) => {
    if (typeof init?.body !== 'string') throw new Error('corps JSON attendu');
    const body = JSON.parse(init.body) as unknown[];
    calls.push({ body, headers: init?.headers as Record<string, string> });
    return Promise.resolve(respond(body));
  };
  return { fn, calls };
}

const okFor = (batch: unknown[]) =>
  Response.json({ data: batch.map(() => ({ status: 'ok', id: 'x' })) });

describe('ExpoPushSender', () => {
  it('envoie par lots de 100 et rend un ticket par message', async () => {
    const { fn, calls } = fakeFetch(okFor);
    const tickets = await new ExpoPushSender(undefined, fn).send(
      Array.from({ length: 150 }, (_, i) => message(i)),
    );
    expect(calls.map((call) => call.body.length)).toEqual([100, 50]);
    expect(tickets).toHaveLength(150);
    expect(tickets.every((ticket) => ticket.ok)).toBe(true);
    expect(calls[0]?.headers.authorization).toBeUndefined();
  });

  it('repère les appareils désinscrits et joint le jeton d’accès', async () => {
    const { fn, calls } = fakeFetch(() =>
      Response.json({
        data: [
          { status: 'ok', id: 'a' },
          { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
          { status: 'error', message: 'trop', details: { error: 'MessageRateExceeded' } },
        ],
      }),
    );
    const tickets = await new ExpoPushSender('secret', fn).send([1, 2, 3].map(message));
    expect(tickets).toEqual([
      { ok: true },
      { ok: false, error: 'DeviceNotRegistered', deviceGone: true },
      { ok: false, error: 'MessageRateExceeded', deviceGone: false },
    ]);
    expect(calls[0]?.headers.authorization).toBe('Bearer secret');
  });

  it('échoue si le service répond en erreur ou de façon inattendue : on réessaiera', async () => {
    const down = fakeFetch(() => new Response('oops', { status: 503 }));
    await expect(new ExpoPushSender(undefined, down.fn).send([message(1)])).rejects.toThrow('503');
    const odd = fakeFetch(() => Response.json({ data: [] }));
    await expect(new ExpoPushSender(undefined, odd.fn).send([message(1)])).rejects.toThrow(
      'inattendue',
    );
  });
});
