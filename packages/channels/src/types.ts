/** A message received from a customer, already normalised across channels. */
export interface InboundMessage {
  /** Channel message id (used to de-duplicate retries). */
  id: string;
  /** Sender phone in international format without "+", e.g. 18095551234. */
  from: string;
  /** Profile name if the channel provides it. */
  name: string | null;
  /** text, image, document, audio, video, sticker, location, interactive, ... */
  type: string;
  /** Text body, button title or media caption; empty when none. */
  text: string;
  hasMedia: boolean;
  /** Channel media id, when hasMedia. */
  mediaId: string | null;
  /** Epoch milliseconds. */
  timestamp: number;
}

export type MediaKind = 'image' | 'document' | 'audio' | 'video';

export interface SendResult {
  id: string | null;
}

/** What the bot needs from any WhatsApp provider. */
export interface Channel {
  readonly name: string;
  sendText(to: string, body: string): Promise<SendResult>;
  /** Re-sends media the customer sent (e.g. to the agent), by its channel media id. */
  sendMedia(to: string, kind: MediaKind, mediaId: string, caption?: string): Promise<SendResult>;
  /** Shows the blue ticks to the customer. Best-effort. */
  markRead(messageId: string): Promise<void>;
}
