import type { Channel, DownloadedMedia } from '@wbs/channels';

/**
 * Web simulator: customers "write" from a browser instead of WhatsApp. Simulated phones start with
 * 999 (not a real country code), so they can never reach a real person. Replies to them are only
 * stored in the database (the simulator page reads them from there), never sent.
 */
export const SIM_PREFIX = '999';
export const isSimulated = (phone: string) => phone.startsWith(SIM_PREFIX);

/** A valid simulated phone: 999 + 8 digits. */
export const isSimPhone = (phone: string) => /^999\d{8}$/.test(phone);

const MAX_PENDING_FILES = 200;

/**
 * Wraps the real channel: simulated phones go nowhere (messages are still stored by the bot),
 * everything else goes to WhatsApp as usual. Files uploaded in the simulator are held here until
 * the bot stores them.
 */
export function createRoutingChannel(real: Channel) {
  const files = new Map<string, DownloadedMedia>();
  let simCount = 0;
  const fakeId = () => `sim-out-${Date.now()}-${++simCount}`;

  const channel: Channel = {
    name: real.name,
    async sendText(to, body) {
      if (isSimulated(to)) return { id: fakeId() };
      return real.sendText(to, body);
    },
    async sendMedia(to, kind, mediaId, caption) {
      // A simulated file can't be forwarded to a real WhatsApp (the agent); send a note instead.
      if (files.has(mediaId) || mediaId.startsWith('sim-')) {
        if (isSimulated(to)) return { id: fakeId() };
        return real.sendText(to, `${caption ?? ''} [archivo del simulador: véalo en el back-office]`.trim());
      }
      if (isSimulated(to)) return { id: fakeId() };
      return real.sendMedia(to, kind, mediaId, caption);
    },
    async markRead(messageId) {
      if (messageId.startsWith('sim-')) return;
      await real.markRead(messageId);
    },
    async downloadMedia(mediaId) {
      const file = files.get(mediaId);
      if (file) {
        files.delete(mediaId);
        return file;
      }
      return real.downloadMedia ? real.downloadMedia(mediaId) : null;
    },
  };

  return {
    channel,
    /** Holds an uploaded file until the bot downloads (stores) it. */
    attach(mediaId: string, file: DownloadedMedia) {
      files.set(mediaId, file);
      if (files.size > MAX_PENDING_FILES) files.delete(files.keys().next().value as string);
    },
  };
}
