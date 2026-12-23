import { createMemoryCache } from '@wbs/cache';
import type { Channel, InboundMessage, MediaKind } from '@wbs/channels';
import { openDatabase } from '@wbs/db';
import { type BotDeps, createBot } from '../src/bot.ts';

export interface Sent {
  to: string;
  body?: string;
  media?: { kind: MediaKind; id: string; caption?: string | undefined };
}

export function fakeChannel(): Channel & { sent: Sent[]; read: string[] } {
  const sent: Sent[] = [];
  const read: string[] = [];
  let n = 0;
  return {
    name: 'fake',
    sent,
    read,
    async sendText(to, body) {
      sent.push({ to, body });
      return { id: `out.${++n}` };
    },
    async sendMedia(to, kind, id, caption) {
      sent.push({ to, media: { kind, id, caption } });
      return { id: `out.${++n}` };
    },
    async markRead(id) {
      read.push(id);
    },
  };
}

export async function setup(overrides: Partial<BotDeps> = {}) {
  const db = await openDatabase({ url: ':memory:' });
  const cache = createMemoryCache();
  const channel = fakeChannel();
  const bot = createBot({ channel, repos: db.repos, cache, agentPhone: '18090000000', ...overrides });
  return { bot, db, cache, channel };
}

let seq = 0;
export function msg(from: string, text: string, extra: Partial<InboundMessage> = {}): InboundMessage {
  return {
    id: `wamid.${++seq}`,
    from,
    name: 'Ana',
    type: 'text',
    text,
    hasMedia: false,
    mediaId: null,
    timestamp: Date.now(),
    ...extra,
  };
}
