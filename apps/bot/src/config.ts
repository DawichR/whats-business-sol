import { parseReminderDays } from '@wbs/core';

export type Provider = 'cloud-api' | 'twilio' | 'baileys';
const PROVIDERS: Provider[] = ['cloud-api', 'twilio', 'baileys'];

export interface BotConfig {
  port: number;
  provider: Provider;
  /** Public base URL of this server, when a proxy hides it (used for Twilio signatures). */
  publicUrl: string | undefined;
  /** Bearer token the back-office uses to call /api/* (send replies, WhatsApp status). */
  apiToken: string | undefined;
  /** Only these numbers get answers (empty = everyone). */
  allowedNumbers: Set<string> | undefined;
  /** Web simulator (/api/simulate) on or off. */
  simulatorEnabled: boolean;
  /** URL this server pings itself on, so free hosts that sleep when idle keep it awake. */
  keepAliveUrl: string | undefined;
  whatsapp: {
    token: string;
    phoneNumberId: string;
    verifyToken: string;
    /** When set, every POST must carry a valid X-Hub-Signature-256. Required in production. */
    appSecret: string | undefined;
    graphVersion: string;
  };
  twilio: {
    accountSid: string;
    authToken: string;
    /** Sender address, e.g. whatsapp:+14155238886 (sandbox). */
    from: string;
    validateSignature: boolean;
  };
  baileys: {
    /** Linked-device session folder (a login: never commit it). Only with authStore = files. */
    authDir: string;
    /** db: session in the database (survives redeploys); files: in authDir. */
    authStore: 'db' | 'files';
    /** Digits only; prints a pairing code instead of a QR. */
    pairingPhone: string | undefined;
  };
  /** Agent's WhatsApp number (international, digits only). Receives new cases and can reply with /r. */
  agentPhone: string | undefined;
  businessName: string | undefined;
  tagline: string | undefined;
  instagramUrl: string | undefined;
  facebookUrl: string | undefined;
  sessionResetHours: number;
  reminders: {
    enabled: boolean;
    /** Days before expiry, largest first, e.g. [30, 7, 1]. */
    days: number[];
    /** IANA zone for "today" and sending hours. */
    timeZone: string;
    /** Local hours when reminders go out: from (included) to until (excluded). */
    hours: { from: number; until: number };
  };
  database: { url: string; authToken: string | undefined };
  cache: { upstashUrl: string | undefined; upstashToken: string | undefined };
}

export class ConfigError extends Error {}

const digits = (v: string | undefined) => v?.replace(/\D/g, '') || undefined;
const opt = (v: string | undefined) => (v?.trim() ? v.trim() : undefined);
const REQUIRED: Record<Provider, string[]> = {
  'cloud-api': ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_VERIFY_TOKEN'],
  twilio: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN'],
  baileys: [],
};

/** Reads and validates configuration from environment variables. Throws ConfigError listing every problem. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): BotConfig {
  const problems: string[] = [];
  const providerRaw = opt(env.WHATSAPP_PROVIDER) ?? 'cloud-api';
  const known = (PROVIDERS as string[]).includes(providerRaw);
  if (!known) {
    problems.push(`WHATSAPP_PROVIDER must be one of ${PROVIDERS.join(', ')} (got "${providerRaw}")`);
  }
  const provider = (known ? providerRaw : 'cloud-api') as Provider;
  for (const k of REQUIRED[provider]) if (!opt(env[k])) problems.push(`${k} is required`);

  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0) problems.push('PORT must be a positive integer');
  const resetHours = Number(env.SESSION_RESET_HOURS ?? 12);
  if (!(resetHours > 0)) problems.push('SESSION_RESET_HOURS must be a positive number');

  const timeZone = opt(env.REMINDER_TIMEZONE) ?? 'America/Santo_Domingo';
  try {
    new Intl.DateTimeFormat('en', { timeZone });
  } catch {
    problems.push(`REMINDER_TIMEZONE is not a valid time zone: ${timeZone}`);
  }
  const hoursMatch = (opt(env.REMINDER_HOURS) ?? '9-19').match(/^(\d{1,2})\s*-\s*(\d{1,2})$/);
  const hourFrom = Number(hoursMatch?.[1] ?? -1);
  const hourUntil = Number(hoursMatch?.[2] ?? -1);
  if (!hoursMatch || hourFrom < 0 || hourUntil > 24 || hourFrom >= hourUntil) {
    problems.push('REMINDER_HOURS must look like 9-19 (local from-until, 0-24)');
  }

  const dbUrl = opt(env.DATABASE_URL) ?? 'file:./data/dev.db';
  const dbToken = opt(env.DATABASE_AUTH_TOKEN);
  if (/^(libsql|https):\/\//.test(dbUrl) && !dbToken) problems.push('DATABASE_AUTH_TOKEN is required for a Turso DATABASE_URL');

  if (env.NODE_ENV === 'production' && provider === 'cloud-api' && !opt(env.WHATSAPP_APP_SECRET)) {
    problems.push('WHATSAPP_APP_SECRET is required in production (webhook signature check)');
  }

  if (problems.length) throw new ConfigError(`Invalid configuration:\n- ${problems.join('\n- ')}`);

  return {
    port,
    provider,
    // Render sets RENDER_EXTERNAL_URL for every web service.
    publicUrl: opt(env.PUBLIC_URL) ?? opt(env.RENDER_EXTERNAL_URL),
    apiToken: opt(env.BOT_API_TOKEN),
    allowedNumbers: parseNumberList(env.ALLOWED_NUMBERS),
    simulatorEnabled: env.SIMULATOR_ENABLED !== 'false',
    keepAliveUrl: env.KEEPALIVE === 'false' ? undefined : (opt(env.KEEPALIVE_URL) ?? opt(env.RENDER_EXTERNAL_URL)),
    whatsapp: {
      token: opt(env.WHATSAPP_TOKEN) ?? '',
      phoneNumberId: opt(env.WHATSAPP_PHONE_NUMBER_ID) ?? '',
      verifyToken: opt(env.WHATSAPP_VERIFY_TOKEN) ?? '',
      appSecret: opt(env.WHATSAPP_APP_SECRET),
      graphVersion: opt(env.GRAPH_API_VERSION) ?? 'v24.0',
    },
    twilio: {
      accountSid: opt(env.TWILIO_ACCOUNT_SID) ?? '',
      authToken: opt(env.TWILIO_AUTH_TOKEN) ?? '',
      from: opt(env.TWILIO_WHATSAPP_FROM) ?? 'whatsapp:+14155238886',
      validateSignature: env.TWILIO_VALIDATE_SIGNATURE !== 'false',
    },
    baileys: {
      authDir: opt(env.BAILEYS_AUTH_DIR) ?? 'data/baileys-auth',
      authStore: env.BAILEYS_AUTH_STORE === 'files' ? 'files' : 'db',
      pairingPhone: digits(env.BAILEYS_PAIRING_PHONE),
    },
    agentPhone: digits(env.AGENT_PHONE),
    businessName: opt(env.BUSINESS_NAME),
    tagline: opt(env.BUSINESS_TAGLINE),
    instagramUrl: opt(env.INSTAGRAM_URL),
    facebookUrl: opt(env.FACEBOOK_URL),
    sessionResetHours: resetHours,
    reminders: {
      enabled: env.REMINDERS_ENABLED !== 'false',
      days: parseReminderDays(env.REMINDER_DAYS),
      timeZone,
      hours: { from: hourFrom, until: hourUntil },
    },
    database: { url: dbUrl, authToken: dbToken },
    cache: { upstashUrl: opt(env.UPSTASH_REDIS_REST_URL), upstashToken: opt(env.UPSTASH_REDIS_REST_TOKEN) },
  };
}

/** "1809 555 1234, +18295550000" → Set of digit strings; undefined when empty. */
export function parseNumberList(value: string | undefined): Set<string> | undefined {
  const list = (value ?? '')
    .split(/[,;\n]+/)
    .map((v) => v.replace(/\D/g, ''))
    .filter((v) => v.length >= 8);
  return list.length ? new Set(list) : undefined;
}
