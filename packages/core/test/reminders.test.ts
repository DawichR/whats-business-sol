import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addDays,
  daysBetween,
  formatDateEs,
  isIsoDate,
  localDateTime,
  parseDate,
  parseReminderDays,
  reminderText,
} from '../src/index.ts';

test('date helpers', () => {
  assert.equal(addDays('2026-12-27', 7), '2027-01-03');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
  assert.equal(daysBetween('2026-12-27', '2027-01-26'), 30);
  assert.equal(formatDateEs('2027-01-15'), '15/01/2027');
  assert.equal(isIsoDate('2027-02-28'), true);
  assert.equal(isIsoDate('2027-02-30'), false);
  assert.equal(isIsoDate('15/01/2027'), false);
  assert.equal(parseDate('15/01/2027'), '2027-01-15');
  assert.equal(parseDate('5-1-2027'), '2027-01-05');
  assert.equal(parseDate('2027-01-15'), '2027-01-15');
  assert.equal(parseDate('31/02/2027'), null);
  assert.equal(parseDate('mañana'), null);
});

test('localDateTime uses the time zone, not UTC', () => {
  // 2027-01-01 02:30 UTC is still Dec 31, 22:30 in Santo Domingo (UTC-4)
  const t = Date.parse('2027-01-01T02:30:00Z');
  assert.deepEqual(localDateTime(t, 'America/Santo_Domingo'), { date: '2026-12-31', hour: 22 });
  assert.deepEqual(localDateTime(t, 'UTC'), { date: '2027-01-01', hour: 2 });
});

test('parseReminderDays: unique, sorted, with fallback', () => {
  assert.deepEqual(parseReminderDays('1, 7,30,7'), [30, 7, 1]);
  assert.deepEqual(parseReminderDays('x,-3'), [30, 7, 1]);
  assert.deepEqual(parseReminderDays(undefined, [5]), [5]);
});

test('reminderText: first name, business, days and renewal hint', () => {
  const t = reminderText({
    holderName: 'Ana María Pérez',
    policyNumber: 'AUTO-123',
    expiresOn: '2027-01-15',
    daysLeft: 7,
    businessName: 'Joan Seguros',
  });
  assert.match(t, /^¡Hola, Ana! 👋 Le escribimos de \*Joan Seguros\*\./);
  assert.match(t, /póliza \*AUTO-123\* vence en \*7 días\* \(15\/01\/2027\)/);
  assert.match(t, /escriba \*2\*/);
  assert.match(reminderText({ holderName: '', policyNumber: 'P', expiresOn: '2027-01-15', daysLeft: 1 }), /vence mañana/);
  assert.match(reminderText({ holderName: 'X', policyNumber: 'P', expiresOn: '2027-01-15', daysLeft: 0 }), /vence hoy/);
});
