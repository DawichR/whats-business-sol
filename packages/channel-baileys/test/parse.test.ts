import assert from 'node:assert/strict';
import { test } from 'node:test';
import { jidToDigits, parseBaileysMessage } from '../src/parse.ts';

const key = { id: 'ABC', remoteJid: '18299703724@s.whatsapp.net', fromMe: false };

test('plain text, name and timestamp', () => {
  const p = parseBaileysMessage({
    key,
    message: { conversation: 'hola' },
    pushName: 'Dawich',
    messageTimestamp: 1_700_000_000,
  });
  assert.equal(p?.jid, '18299703724@s.whatsapp.net');
  assert.deepEqual(p?.message, {
    id: 'ABC',
    from: '18299703724',
    name: 'Dawich',
    type: 'text',
    text: 'hola',
    hasMedia: false,
    mediaId: null,
    timestamp: 1_700_000_000_000,
  });
});

test('extended text inside an ephemeral wrapper', () => {
  const p = parseBaileysMessage({
    key,
    message: { ephemeralMessage: { message: { extendedTextMessage: { text: '1' } } } },
  });
  assert.equal(p?.message.text, '1');
  assert.equal(p?.message.type, 'text');
});

test('image with caption is forwardable media', () => {
  const p = parseBaileysMessage({ key, message: { imageMessage: { caption: 'cédula' } } });
  assert.equal(p?.message.type, 'image');
  assert.equal(p?.message.text, 'cédula');
  assert.equal(p?.message.hasMedia, true);
  assert.equal(p?.message.mediaId, 'ABC');
});

test('document without caption uses the file name', () => {
  const p = parseBaileysMessage({
    key,
    message: { documentWithCaptionMessage: { message: { documentMessage: { fileName: 'poliza.pdf' } } } },
  });
  assert.equal(p?.message.type, 'document');
  assert.equal(p?.message.text, 'poliza.pdf');
});

test('LID chat: answers to the LID, reports the phone number', () => {
  const p = parseBaileysMessage({
    key: { id: 'L1', remoteJid: '123456789@lid', remoteJidAlt: '18299703724@s.whatsapp.net' },
    message: { conversation: 'hola' },
  });
  assert.equal(p?.jid, '123456789@lid');
  assert.equal(p?.message.from, '18299703724');
});

test('ignores own messages, groups, status and protocol messages', () => {
  assert.equal(parseBaileysMessage({ key: { ...key, fromMe: true }, message: { conversation: 'x' } }), null);
  const from = (remoteJid: string) =>
    parseBaileysMessage({ key: { ...key, remoteJid }, message: { conversation: 'x' } });
  assert.equal(from('1203@g.us'), null);
  assert.equal(from('status@broadcast'), null);
  assert.equal(parseBaileysMessage({ key, message: { protocolMessage: { type: 0 } } }), null);
  assert.equal(parseBaileysMessage({ key, message: null }), null);
});

test('jidToDigits strips device suffix', () => {
  assert.equal(jidToDigits('18299703724:12@s.whatsapp.net'), '18299703724');
});
