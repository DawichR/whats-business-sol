import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ConversationState,
  DEFAULT_TAGLINE,
  type FlowResult,
  menuText,
  normalize,
  type Session,
  step,
  withSocialLinks,
} from '../src/index.ts';

function chat(messages: Array<string | { text: string; hasMedia: boolean }>): {
  results: FlowResult[];
  session: Session | undefined;
} {
  let session: Session | undefined;
  const results: FlowResult[] = [];
  for (const m of messages) {
    const r = step(session, typeof m === 'string' ? { text: m, hasMedia: false } : m);
    session = r.session;
    results.push(r);
  }
  return { results, session };
}

const reply = (r: FlowResult | undefined, i = 0): string => r?.replies[i] ?? '';

test('first message shows the menu', () => {
  const { results } = chat(['buenas']);
  assert.match(reply(results[0]), /atendemos 24\/7/);
});

test('vehicle Full quote asks for documents and notifies the agent', () => {
  const { results, session } = chat(['hola', '1', '3', { text: '', hasMedia: true }]);
  assert.match(reply(results[2]), /Matrícula/);
  assert.match(reply(results[3]), /Gracias por los datos/);
  assert.deepEqual(results[3]?.agentNotice, { reason: 'Cotización Vehículo – Full', followUp: false });
  assert.equal(session?.state, ConversationState.WithAgent);
});

test('health quote by free text', () => {
  const { results } = chat(['hola', '1', 'Salud']);
  assert.match(reply(results[2]), /menores de edad/);
});

test('renewal asks for the policy number', () => {
  const { results } = chat(['hola', '2', 'POL-12345']);
  assert.match(reply(results[1]), /número de póliza/);
  assert.equal(results[2]?.agentNotice?.reason, 'Renovación');
});

test('claim asks for the claim number', () => {
  const { results } = chat(['hola', '3']);
  assert.match(reply(results[1]), /número de reclamo/);
});

test('invalid option keeps the state', () => {
  const { results, session } = chat(['hola', '9']);
  assert.match(reply(results[1]), /No entendí/);
  assert.equal(session?.state, ConversationState.Menu);
});

test('with agent: bot stays quiet but forwards', () => {
  const { results } = chat(['hola', '4', 'tengo una duda', 'otra cosa']);
  assert.deepEqual(results[3]?.replies, []);
  assert.equal(results[3]?.agentNotice?.followUp, true);
});

test('"0" returns to the menu at any time', () => {
  const { results, session } = chat(['hola', '4', 'duda', '0']);
  assert.match(reply(results[3]), /Responda con el número/);
  assert.equal(session?.state, ConversationState.Menu);
});

test('resets after inactivity', () => {
  const r1 = step(undefined, { text: 'hola', hasMedia: false, now: 0 });
  const r2 = step(r1.session, { text: '2', hasMedia: false, now: 1000 });
  const r3 = step(r2.session, { text: 'algo', hasMedia: false, now: 13 * 3_600_000 });
  assert.match(reply(r3), /atendemos/);
});

test('normalize strips accents and keycap emoji', () => {
  assert.equal(normalize('  Vehículo '), 'vehiculo');
  assert.equal(normalize('1️⃣'), '1');
});

test('social links are appended only when set', () => {
  assert.equal(withSocialLinks('M', {}), 'M');
  assert.match(withSocialLinks('M', { instagram: 'https://instagram.com/x' }), /Instagram: https/);
});

test('welcome menu greets by business name with the motivational line', () => {
  const m = menuText({ businessName: 'Joan Seguros' });
  assert.match(m, /^¡Hola! 👋 Bienvenido a \*Joan Seguros\*\./);
  assert.ok(m.includes(DEFAULT_TAGLINE));
  assert.match(menuText({ businessName: 'X', tagline: 'Siempre con usted.' }), /Siempre con usted\./);
  assert.match(menuText(), /Gracias por escribirnos/);
});
