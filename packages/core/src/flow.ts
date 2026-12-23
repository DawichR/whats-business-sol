import { defaultTexts } from './texts.ts';
import {
  type AgentNotice,
  type BotTexts,
  type CaseReason,
  ConversationState,
  type FlowOptions,
  type FlowResult,
  type IncomingMessage,
  type Session,
} from './types.ts';

const MENU_COMMANDS = new Set([
  '0',
  'menu',
  'inicio',
  'hola',
  'buenas',
  'buenos dias',
  'buenas tardes',
  'buenas noches',
]);

/** Lower-case, trim, strip accents and keycap emoji formatting ("1️⃣" → "1"). */
export function normalize(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\uFE0F\u20E3]/g, '');
}

function quoteOption(t: string): { reason: CaseReason; vehicle: boolean } | undefined {
  const byNumber: Record<string, { reason: CaseReason; vehicle: boolean }> = {
    '1': { reason: 'Cotización Vehículo – Ley', vehicle: true },
    '2': { reason: 'Cotización Vehículo – Semifull', vehicle: true },
    '3': { reason: 'Cotización Vehículo – Full', vehicle: true },
    '4': { reason: 'Cotización Salud', vehicle: false },
  };
  if (byNumber[t]) return byNumber[t];
  if (t.includes('salud')) return byNumber['4'];
  if (t.includes('semifull')) return byNumber['2'];
  if (t.includes('full')) return byNumber['3'];
  if (t.includes('ley') || t.includes('vehiculo')) return byNumber['1'];
  return undefined;
}

/**
 * Pure conversation step: given the stored session and an incoming message,
 * returns the replies to send, the new session and an optional agent notice.
 */
export function step(session: Session | undefined, msg: IncomingMessage, opts: FlowOptions = {}): FlowResult {
  const texts: BotTexts = { ...defaultTexts, ...opts.texts };
  const resetMs = (opts.resetAfterHours ?? 12) * 3_600_000;
  const now = msg.now ?? Date.now();

  let s: Session = session ?? { state: ConversationState.New };
  if (s.updatedAt !== undefined && now - s.updatedAt > resetMs) s = { state: ConversationState.New };

  const t = normalize(msg.text);
  const out = (replies: string[], changes: Partial<Session> = {}, agentNotice?: AgentNotice): FlowResult => ({
    replies,
    session: { ...s, ...changes, updatedAt: now },
    ...(agentNotice ? { agentNotice } : {}),
  });
  const toMenu = () => out([texts.menu], { state: ConversationState.Menu, reason: undefined });

  if (MENU_COMMANDS.has(t)) return toMenu();

  switch (s.state) {
    case ConversationState.New:
      return toMenu();

    case ConversationState.Menu:
      if (t === '1') return out([texts.quoteType], { state: ConversationState.QuoteType });
      if (t === '2') return out([texts.askPolicy], { state: ConversationState.AwaitingData, reason: 'Renovación' });
      if (t === '3') return out([texts.askClaim], { state: ConversationState.AwaitingData, reason: 'Reclamo' });
      if (t === '4') return out([texts.askQuestion], { state: ConversationState.AwaitingData, reason: 'Consulta' });
      return out([texts.invalidOption]);

    case ConversationState.QuoteType: {
      const option = quoteOption(t);
      if (!option) return out([texts.invalidOption]);
      return out([option.vehicle ? texts.askVehicleDocs : texts.askHealthDocs], {
        state: ConversationState.AwaitingData,
        reason: option.reason,
      });
    }

    case ConversationState.AwaitingData:
      return out([texts.thanks], { state: ConversationState.WithAgent }, { reason: s.reason, followUp: false });

    case ConversationState.WithAgent:
      return out([], {}, { reason: s.reason, followUp: true });

    default:
      return toMenu();
  }
}
