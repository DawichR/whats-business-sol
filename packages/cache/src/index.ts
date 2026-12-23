import { createMemoryCache } from './memory.ts';
import type { Cache } from './types.ts';
import { createUpstashCache } from './upstash.ts';

export { createMemoryCache, type MemoryCacheOptions } from './memory.ts';
export type { Cache } from './types.ts';
export { createUpstashCache, type UpstashCacheOptions } from './upstash.ts';

export interface CacheOptions {
  upstashUrl?: string | undefined;
  upstashToken?: string | undefined;
  /** Namespace for every key. Default "wbs:". */
  prefix?: string;
}

/** Upstash when both URL and token are set, otherwise in memory. */
export function createCache(opts: CacheOptions = {}): Cache {
  const prefix = opts.prefix ?? 'wbs:';
  if (opts.upstashUrl && opts.upstashToken) {
    return createUpstashCache({ url: opts.upstashUrl, token: opts.upstashToken, prefix });
  }
  return createMemoryCache({ prefix });
}

/** Key builders and TTLs shared by the bot and the back-office. */
export const cacheKeys = {
  /** Conversation state per customer. */
  session: (phone: string) => `session:${phone}`,
  /** Incoming WhatsApp message IDs already processed (Meta retries webhooks). */
  processedMessage: (id: string) => `msg:${id}`,
  /** Bot texts and settings. */
  config: () => 'config',
  /** Back-office dashboard numbers. */
  dashboard: () => 'dashboard',
} as const;

export const cacheTtl = {
  session: 12 * 3600,
  processedMessage: 24 * 3600,
  config: 300,
  dashboard: 60,
} as const;
