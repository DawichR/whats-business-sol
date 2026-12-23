/**
 * Values are stored as JSON, so anything JSON-serialisable works and
 * every read returns a fresh copy (same behaviour in memory and in Redis).
 */
export interface Cache {
  readonly kind: 'memory' | 'upstash';
  get<T>(key: string): Promise<T | undefined>;
  /** ttlSeconds omitted = no expiry. */
  set<T>(key: string, value: T, ttlSeconds?: number): Promise<void>;
  /** Stores only if the key is absent. Returns true when stored (use for de-duplication and locks). */
  setIfAbsent<T>(key: string, value: T, ttlSeconds?: number): Promise<boolean>;
  delete(key: string): Promise<void>;
}
