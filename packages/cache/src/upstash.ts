import type { Cache } from './types.ts';

export interface UpstashCacheOptions {
  /** UPSTASH_REDIS_REST_URL, e.g. https://xxx.upstash.io */
  url: string;
  /** UPSTASH_REDIS_REST_TOKEN */
  token: string;
  prefix?: string;
  /** Injectable for tests. Defaults to global fetch. */
  fetch?: typeof fetch;
}

/** Upstash Redis through its REST API (one HTTP call per command). */
export function createUpstashCache(opts: UpstashCacheOptions): Cache {
  const url = opts.url.replace(/\/$/, '');
  const prefix = opts.prefix ?? '';
  const doFetch = opts.fetch ?? fetch;

  async function command(args: Array<string | number>): Promise<unknown> {
    const res = await doFetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${opts.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    });
    const data = (await res.json().catch(() => ({}))) as { result?: unknown; error?: string };
    if (!res.ok || data.error) throw new Error(`Upstash ${res.status}: ${data.error ?? 'request failed'}`);
    return data.result;
  }

  const ttlArgs = (ttl?: number) => (ttl ? ['EX', Math.max(1, Math.round(ttl))] : []);

  return {
    kind: 'upstash',
    async get<T>(key: string) {
      const raw = await command(['GET', prefix + key]);
      return typeof raw === 'string' ? (JSON.parse(raw) as T) : undefined;
    },
    async set(key, value, ttlSeconds) {
      await command(['SET', prefix + key, JSON.stringify(value), ...ttlArgs(ttlSeconds)]);
    },
    async setIfAbsent(key, value, ttlSeconds) {
      const r = await command(['SET', prefix + key, JSON.stringify(value), 'NX', ...ttlArgs(ttlSeconds)]);
      return r === 'OK';
    },
    async delete(key) {
      await command(['DEL', prefix + key]);
    },
  };
}
