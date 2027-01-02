import { type Cache, cacheKeys, cacheTtl } from '@wbs/cache';
import type { Channel, InboundMessage, MediaKind } from '@wbs/channels';
import {
  defaultTexts,
  formatDateEs,
  localDateTime,
  menuText,
  parseDate,
  type Session,
  step,
  withSocialLinks,
} from '@wbs/core';
import type { Repositories } from '@wbs/db';

export interface BotDeps {
  channel: Channel;
  repos: Repositories;
  cache: Cache;
  agentPhone?: string | undefined;
  /** Shown in the welcome ("Bienvenido a …"). */
  businessName?: string | undefined;
  /** Motivational line under the greeting; a default is used when empty. */
  tagline?: string | undefined;
  instagramUrl?: string | undefined;
  facebookUrl?: string | undefined;
  sessionResetHours?: number;
  /**
   * When set, only these numbers (plus the agent and the web simulator) get answers; everyone else
   * is ignored and not stored. Lets you test on a personal number without answering your contacts.
   */
  allowedNumbers?: Set<string> | undefined;
  /** IANA zone for "today" in agent commands (default America/Santo_Domingo). */
  timeZone?: string;
  /** Reminder schedule, shown when the agent registers a policy. */
  reminderDays?: number[];
  now?: () => number;
  log?: (event: string, data?: Record<string, unknown>) => void;
}

export interface HandleResult {
  /** false when the message was a duplicate (Meta retry) or from a number outside the allow-list. */
  processed: boolean;
  replies: number;
  caseId?: number;
}

const FORWARDABLE = new Set<string>(['image', 'document', 'audio', 'video']);

/** The bot's behaviour for one incoming message. Pure orchestration over the injected ports. */
export function createBot(deps: BotDeps) {
  const log = deps.log ?? (() => undefined);
  const texts = {
    ...defaultTexts,
    menu: withSocialLinks(menuText({ businessName: deps.businessName, tagline: deps.tagline }), {
      ...(deps.instagramUrl ? { instagram: deps.instagramUrl } : {}),
      ...(deps.facebookUrl ? { facebook: deps.facebookUrl } : {}),
    }),
  };

  async function send(to: string, body: string): Promise<void> {
    const r = await deps.channel.sendText(to, body);
    await deps.repos.messages.add({ phone: to, direction: 'out', body, waMessageId: r.id });
  }

  /** Commands the agent sends to the bot number: /r, /menu, /poliza, /polizas, /borrar. */
  async function agentCommand(text: string): Promise<number> {
    const agent = deps.agentPhone ?? '';
    const reply = text.match(/^\/r\s+\+?(\d+)\s+([\s\S]+)$/i);
    if (reply?.[1] && reply[2]) {
      await deps.repos.contacts.touch(reply[1]);
      await send(reply[1], reply[2].trim());
      await deps.channel.sendText(agent, `✅ Enviado a +${reply[1]}`);
      return 2;
    }
    const policy = text.match(/^\/poliza\s+\+?(\d+)\s+(\S+)\s+(\S+)\s*([\s\S]*)$/i);
    if (policy?.[1] && policy[2] && policy[3]) {
      const expiresOn = parseDate(policy[3]);
      if (!expiresOn) {
        await deps.channel.sendText(agent, `❌ Fecha no válida: ${policy[3]}. Use 15/01/2027 o 2027-01-15.`);
        return 1;
      }
      const holderName = (policy[4] ?? '').trim();
      await deps.repos.policies.upsert({ policyNumber: policy[2], holderName, phone: policy[1], expiresOn });
      const days = deps.reminderDays?.length ? ` Recordatorios: ${deps.reminderDays.join(', ')} días antes.` : '';
      await deps.channel.sendText(
        agent,
        `✅ Póliza ${policy[2]}${holderName ? ` de ${holderName}` : ''} (+${policy[1]}) vence el ${formatDateEs(expiresOn)}.${days}`,
      );
      return 1;
    }
    if (/^\/polizas$/i.test(text)) {
      const today = localDateTime((deps.now ?? Date.now)(), deps.timeZone ?? 'America/Santo_Domingo').date;
      const list = await deps.repos.policies.upcoming(today, 15);
      const lines = list.map(
        (p) => `• ${formatDateEs(p.expiresOn)} — ${p.policyNumber}${p.holderName ? ` (${p.holderName})` : ''} +${p.phone}`,
      );
      await deps.channel.sendText(
        agent,
        lines.length ? `📋 Próximos vencimientos:\n${lines.join('\n')}` : '📋 No hay pólizas por vencer registradas.',
      );
      return 1;
    }
    const remove = text.match(/^\/borrar\s+(\S+)$/i);
    if (remove?.[1]) {
      const ok = await deps.repos.policies.remove(remove[1]);
      await deps.channel.sendText(agent, ok ? `🗑️ Póliza ${remove[1]} eliminada.` : `❌ No encontré la póliza ${remove[1]}.`);
      return 1;
    }
    const menu = text.match(/^\/menu\s+\+?(\d+)$/i);
    if (menu?.[1]) {
      await deps.cache.delete(cacheKeys.session(menu[1]));
      await deps.channel.sendText(agent, `✅ +${menu[1]} verá el menú en su próximo mensaje`);
      return 1;
    }
    await deps.channel.sendText(
      agent,
      'Comandos:\n' +
        '/r 18095551234 texto → responde al cliente\n' +
        '/menu 18095551234 → lo devuelve al menú\n' +
        '/poliza 18095551234 AUTO-123 15/01/2027 Ana Pérez → registra una póliza para recordarle el vencimiento\n' +
        '/polizas → próximos vencimientos\n' +
        '/borrar AUTO-123 → elimina una póliza',
    );
    return 1;
  }

  async function handle(msg: InboundMessage): Promise<HandleResult> {
    const allowed = deps.allowedNumbers;
    if (allowed && !allowed.has(msg.from) && msg.from !== deps.agentPhone && !msg.from.startsWith('999')) {
      log('ignored_not_allowed', { from: msg.from.slice(0, -4).replace(/\d/g, '•') + msg.from.slice(-4) });
      return { processed: false, replies: 0 };
    }
    if (!(await deps.cache.setIfAbsent(cacheKeys.processedMessage(msg.id), 1, cacheTtl.processedMessage))) {
      log('duplicate', { id: msg.id });
      return { processed: false, replies: 0 };
    }
    void deps.channel.markRead(msg.id);

    await deps.repos.contacts.touch(msg.from, msg.name);
    await deps.repos.messages.add({
      phone: msg.from,
      direction: 'in',
      kind: msg.type,
      body: msg.text || null,
      waMessageId: msg.id,
    });

    if (deps.agentPhone && msg.from === deps.agentPhone && msg.text.startsWith('/')) {
      return { processed: true, replies: await agentCommand(msg.text.trim()) };
    }

    const sessionKey = cacheKeys.session(msg.from);
    const previous = await deps.cache.get<Session>(sessionKey);
    const result = step(
      previous,
      { text: msg.text, hasMedia: msg.hasMedia, now: msg.timestamp },
      { resetAfterHours: deps.sessionResetHours ?? 12, texts },
    );
    await deps.cache.set(sessionKey, result.session, cacheTtl.session);

    for (const body of result.replies) await send(msg.from, body);

    let caseId: number | undefined;
    const notice = result.agentNotice;
    if (notice) {
      const reason = notice.reason ?? 'Consulta';
      if (!notice.followUp) caseId = (await deps.repos.cases.open(msg.from, reason)).id;
      if (deps.agentPhone && deps.agentPhone !== msg.from) {
        const who = `${msg.name ?? 'Cliente'} (+${msg.from})`;
        const what = msg.hasMedia ? `[${msg.type}]${msg.text ? ` ${msg.text}` : ''}` : msg.text;
        const head = notice.followUp ? `💬 Seguimiento: *${reason}*` : `🔔 Nuevo caso #${caseId}: *${reason}*`;
        await deps.channel.sendText(
          deps.agentPhone,
          `${head}\nCliente: ${who}\nMensaje: ${what}\n\nResponder: /r ${msg.from} ...`,
        );
        if (msg.mediaId && FORWARDABLE.has(msg.type)) {
          await deps.channel
            .sendMedia(deps.agentPhone, msg.type as MediaKind, msg.mediaId, `De ${who}`)
            .catch((err: Error) => log('forward_media_failed', { error: err.message }));
        }
      }
    }

    await storeMedia(msg);
    log('handled', { from: msg.from, state: result.session.state, replies: result.replies.length });
    return { processed: true, replies: result.replies.length, ...(caseId ? { caseId } : {}) };
  }

  /** Saves the file a customer sent (ID card, licence…) so the back-office can show it. Best-effort. */
  async function storeMedia(msg: InboundMessage): Promise<void> {
    if (!msg.hasMedia || !msg.mediaId || !deps.channel.downloadMedia) return;
    try {
      const file = await deps.channel.downloadMedia(msg.mediaId);
      if (!file) return;
      if (file.data.byteLength > MAX_MEDIA_BYTES) {
        log('media_too_large', { id: msg.id, bytes: file.data.byteLength });
        return;
      }
      await deps.repos.media.save({
        messageId: msg.id,
        phone: msg.from,
        mimeType: file.mimeType,
        fileName: file.fileName ?? null,
        data: file.data,
      });
    } catch (err) {
      log('media_save_failed', { id: msg.id, error: (err as Error).message });
    }
  }

  /** Sends a message typed by the agent in the back-office (stored in the customer's history). */
  async function reply(to: string, text: string): Promise<string | null> {
    const phone = to.replace(/\D/g, '');
    await deps.repos.contacts.touch(phone);
    const r = await deps.channel.sendText(phone, text);
    await deps.repos.messages.add({ phone, direction: 'out', body: text, waMessageId: r.id });
    return r.id;
  }

  return { handle, reply };
}

/** Files above this size are not stored (they still reach the agent on WhatsApp). */
const MAX_MEDIA_BYTES = 8 * 1024 * 1024;

export type Bot = ReturnType<typeof createBot>;
