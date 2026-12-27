import type { BaileysModule } from './socket.ts';

/** Where the session lives: any key/value store (the bot uses the `wa_auth` table). */
export interface AuthStore {
  read(key: string): Promise<string | undefined>;
  /** null deletes the key. */
  write(key: string, value: string | null): Promise<void>;
  /** Forgets everything (used to link again). */
  clear(): Promise<void>;
}

/**
 * Keys the bot does not need to keep across restarts. `message-secret` grows with every message in
 * every chat and group of the linked number (hundreds of thousands on a personal phone) and is only
 * used to decrypt poll votes and reactions.
 */
const MEMORY_ONLY = new Set(['message-secret']);
const MEMORY_LIMIT = 5000;

/**
 * Baileys auth state backed by an AuthStore. Same data and encoding as `useMultiFileAuthState`
 * (JSON with Baileys' BufferJSON), but in a database, so the WhatsApp link survives redeploys on
 * hosts with an ephemeral disk.
 */
export async function useStoreAuthState(baileys: BaileysModule, store: AuthStore) {
  const { BufferJSON, initAuthCreds, proto } = baileys;
  const memory = new Map<string, unknown>();

  const read = async (key: string): Promise<unknown> => {
    const raw = await store.read(key);
    return raw === undefined ? null : JSON.parse(raw, BufferJSON.reviver);
  };
  const write = (key: string, value: unknown) =>
    store.write(key, value === null || value === undefined ? null : JSON.stringify(value, BufferJSON.replacer));

  const creds = ((await read('creds')) as ReturnType<typeof initAuthCreds> | null) ?? initAuthCreds();

  const keys = {
    async get(type: string, ids: string[]): Promise<Record<string, unknown>> {
      const out: Record<string, unknown> = {};
      await Promise.all(
        ids.map(async (id) => {
          const key = `${type}-${id}`;
          let value = MEMORY_ONLY.has(type) ? (memory.get(key) ?? null) : await read(key);
          if (type === 'app-state-sync-key' && value) value = proto.Message.AppStateSyncKeyData.fromObject(value);
          if (value !== null && value !== undefined) out[id] = value;
        }),
      );
      return out;
    },
    async set(data: Record<string, Record<string, unknown>>): Promise<void> {
      const writes: Promise<void>[] = [];
      for (const type of Object.keys(data)) {
        for (const [id, value] of Object.entries(data[type] ?? {})) {
          const key = `${type}-${id}`;
          if (MEMORY_ONLY.has(type)) {
            if (value) memory.set(key, value);
            else memory.delete(key);
            if (memory.size > MEMORY_LIMIT) memory.delete(memory.keys().next().value as string);
            continue;
          }
          writes.push(write(key, value ?? null));
        }
      }
      await Promise.all(writes);
    },
  };

  return {
    state: { creds, keys },
    saveCreds: () => write('creds', creds),
  };
}
