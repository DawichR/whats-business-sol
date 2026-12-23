import type { Cache } from './types.ts';

export interface MemoryCacheOptions {
  /** Oldest-used entries are evicted beyond this size. Default 10 000. */
  maxEntries?: number;
  prefix?: string;
  /** Injectable clock for tests (epoch ms). */
  now?: () => number;
}

interface Entry {
  json: string;
  expiresAt: number | null;
}

/** In-process cache with TTL and LRU eviction. Lost on restart; one process only. */
export function createMemoryCache(opts: MemoryCacheOptions = {}): Cache & { size(): number } {
  const max = opts.maxEntries ?? 10_000;
  const prefix = opts.prefix ?? '';
  const now = opts.now ?? Date.now;
  const map = new Map<string, Entry>();

  const live = (k: string): Entry | undefined => {
    const e = map.get(k);
    if (!e) return undefined;
    if (e.expiresAt !== null && e.expiresAt <= now()) {
      map.delete(k);
      return undefined;
    }
    return e;
  };

  const put = (k: string, value: unknown, ttl?: number) => {
    map.delete(k);
    map.set(k, { json: JSON.stringify(value), expiresAt: ttl ? now() + ttl * 1000 : null });
    while (map.size > max) {
      const oldest = map.keys().next();
      if (oldest.done) break;
      map.delete(oldest.value);
    }
  };

  return {
    kind: 'memory',
    async get<T>(key: string) {
      const k = prefix + key;
      const e = live(k);
      if (!e) return undefined;
      map.delete(k);
      map.set(k, e); // mark as recently used
      return JSON.parse(e.json) as T;
    },
    async set(key, value, ttlSeconds) {
      put(prefix + key, value, ttlSeconds);
    },
    async setIfAbsent(key, value, ttlSeconds) {
      const k = prefix + key;
      if (live(k)) return false;
      put(k, value, ttlSeconds);
      return true;
    },
    async delete(key) {
      map.delete(prefix + key);
    },
    size: () => map.size,
  };
}
