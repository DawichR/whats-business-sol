import type { Channel } from '@wbs/channels';
import { addDays, daysBetween, localDateTime, reminderText } from '@wbs/core';
import type { Policy, Repositories } from '@wbs/db';

export interface ReminderJobDeps {
  repos: Repositories;
  channel: Channel;
  /** Days before expiry, e.g. [30, 7, 1]. */
  days: number[];
  /** IANA zone that decides "today" and the sending hours (e.g. America/Santo_Domingo). */
  timeZone: string;
  /** Local hours when reminders may go out: from (included) to until (excluded). */
  hours?: { from: number; until: number };
  businessName?: string | undefined;
  /** Gets a summary after each run that sent something. */
  agentPhone?: string | undefined;
  log?: (event: string, data?: Record<string, unknown>) => void;
  now?: () => number;
}

export interface ReminderRun {
  sent: number;
  failed: number;
  /** Why nothing was checked: outside sending hours, or a run already in progress. */
  skipped?: 'hours' | 'busy';
}

/**
 * Which reminder a policy is due for today: the smallest configured day count that is still
 * ≥ the days left. A policy 5 days from expiry with days [30, 7, 1] is due for the "7" reminder,
 * so a reminder missed while the bot was off still goes out (once) on the next run.
 */
export function dueStage(daysLeft: number, days: number[]): number | undefined {
  if (daysLeft < 0) return undefined;
  const fit = days.filter((d) => d >= daysLeft);
  return fit.length ? Math.min(...fit) : undefined;
}

/** Sends policy-expiry reminders. Each (policy, expiry, stage) goes out at most once. */
export function createReminderJob(deps: ReminderJobDeps) {
  const log = deps.log ?? (() => undefined);
  const now = deps.now ?? Date.now;
  const hours = deps.hours ?? { from: 9, until: 19 };
  const maxDays = Math.max(0, ...deps.days);
  let busy = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  let first: ReturnType<typeof setTimeout> | undefined;

  async function remind(p: Policy, today: string, stage: number): Promise<boolean> {
    if (!(await deps.repos.reminders.claim(p.policyNumber, p.expiresOn, stage))) return false;
    try {
      const body = reminderText({
        holderName: p.holderName,
        policyNumber: p.policyNumber,
        expiresOn: p.expiresOn,
        daysLeft: daysBetween(today, p.expiresOn),
        businessName: deps.businessName,
      });
      await deps.repos.contacts.touch(p.phone, p.holderName || null);
      const r = await deps.channel.sendText(p.phone, body);
      await deps.repos.messages.add({ phone: p.phone, direction: 'out', body, waMessageId: r.id });
      return true;
    } catch (err) {
      await deps.repos.reminders.release(p.policyNumber, p.expiresOn, stage).catch(() => undefined);
      throw err;
    }
  }

  async function runOnce(): Promise<ReminderRun> {
    const { date: today, hour } = localDateTime(now(), deps.timeZone);
    if (hour < hours.from || hour >= hours.until) return { sent: 0, failed: 0, skipped: 'hours' };
    if (busy) return { sent: 0, failed: 0, skipped: 'busy' };
    busy = true;
    const run: ReminderRun = { sent: 0, failed: 0 };
    const sentLines: string[] = [];
    try {
      const policies = await deps.repos.policies.expiringBetween(today, addDays(today, maxDays));
      for (const p of policies) {
        const stage = dueStage(daysBetween(today, p.expiresOn), deps.days);
        if (stage === undefined) continue;
        try {
          if (await remind(p, today, stage)) {
            run.sent++;
            sentLines.push(`• ${p.policyNumber} (${p.holderName || `+${p.phone}`})`);
          }
        } catch (err) {
          run.failed++;
          log('reminder_failed', { policy: p.policyNumber, error: (err as Error).message });
        }
      }
    } finally {
      busy = false;
    }
    if (run.sent || run.failed) log('reminders_run', { ...run });
    if (run.sent && deps.agentPhone) {
      const head = `🔔 Recordatorios de vencimiento enviados (${run.sent}):`;
      await deps.channel.sendText(deps.agentPhone, `${head}\n${sentLines.join('\n')}`).catch(() => undefined);
    }
    return run;
  }

  return {
    runOnce,
    /** Checks now (after a short delay) and then every `intervalMs`. Timers don't keep the process alive. */
    start(intervalMs = 60 * 60 * 1000, firstDelayMs = 15_000): void {
      const tick = () => void runOnce().catch((err) => log('reminders_error', { error: (err as Error).message }));
      first = setTimeout(tick, firstDelayMs);
      timer = setInterval(tick, intervalMs);
      first.unref?.();
      timer.unref?.();
    },
    stop(): void {
      if (first) clearTimeout(first);
      if (timer) clearInterval(timer);
    },
  };
}
