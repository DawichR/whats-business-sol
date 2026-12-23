export interface BotConfig {
  port: number;
  whatsapp: {
    token: string;
    phoneNumberId: string;
    verifyToken: string;
    /** When set, every POST must carry a valid X-Hub-Signature-256. Required in production. */
    appSecret: string | undefined;
    graphVersion: string;
  };
  /** Agent's WhatsApp number (international, digits only). Receives new cases and can reply with /r. */
  agentPhone: string | undefined;
  instagramUrl: string | undefined;
  facebookUrl: string | undefined;
  sessionResetHours: number;
  database: { url: string; authToken: string | undefined };
  cache: { upstashUrl: string | undefined; upstashToken: string | undefined };
}

export class ConfigError extends Error {}

const digits = (v: string | undefined) => v?.replace(/\D/g, '') || undefined;
const opt = (v: string | undefined) => (v?.trim() ? v.trim() : undefined);

/** Reads and validates configuration from environment variables. Throws ConfigError listing every problem. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): BotConfig {
  const missing = ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_VERIFY_TOKEN'].filter((k) => !opt(env[k]));
  const problems = missing.map((k) => `${k} is required`);

  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0) problems.push('PORT must be a positive integer');
  const resetHours = Number(env.SESSION_RESET_HOURS ?? 12);
  if (!(resetHours > 0)) problems.push('SESSION_RESET_HOURS must be a positive number');

  const dbUrl = opt(env.DATABASE_URL) ?? 'file:./data/dev.db';
  const dbToken = opt(env.DATABASE_AUTH_TOKEN);
  if (/^(libsql|https):\/\//.test(dbUrl) && !dbToken) problems.push('DATABASE_AUTH_TOKEN is required for a Turso DATABASE_URL');

  if (env.NODE_ENV === 'production' && !opt(env.WHATSAPP_APP_SECRET)) {
    problems.push('WHATSAPP_APP_SECRET is required in production (webhook signature check)');
  }

  if (problems.length) throw new ConfigError(`Invalid configuration:\n- ${problems.join('\n- ')}`);

  return {
    port,
    whatsapp: {
      token: opt(env.WHATSAPP_TOKEN) ?? '',
      phoneNumberId: opt(env.WHATSAPP_PHONE_NUMBER_ID) ?? '',
      verifyToken: opt(env.WHATSAPP_VERIFY_TOKEN) ?? '',
      appSecret: opt(env.WHATSAPP_APP_SECRET),
      graphVersion: opt(env.GRAPH_API_VERSION) ?? 'v24.0',
    },
    agentPhone: digits(env.AGENT_PHONE),
    instagramUrl: opt(env.INSTAGRAM_URL),
    facebookUrl: opt(env.FACEBOOK_URL),
    sessionResetHours: resetHours,
    database: { url: dbUrl, authToken: dbToken },
    cache: { upstashUrl: opt(env.UPSTASH_REDIS_REST_URL), upstashToken: opt(env.UPSTASH_REDIS_REST_TOKEN) },
  };
}
