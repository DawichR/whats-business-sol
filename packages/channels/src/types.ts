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

/** A file the customer sent, downloaded from the provider. */
export interface DownloadedMedia {
  data: Uint8Array;
  mimeType: string;
  fileName?: string | undefined;
}

/** What the bot needs from any WhatsApp provider. */
export interface Channel {
  readonly name: string;
  sendText(to: string, body: string): Promise<SendResult>;
  /** Re-sends media the customer sent (e.g. to the agent), by its channel media id. */
  sendMedia(to: string, kind: MediaKind, mediaId: string, caption?: string): Promise<SendResult>;
  /** Shows the blue ticks to the customer. Best-effort. */
  markRead(messageId: string): Promise<void>;
  /** Downloads a file the customer sent, by its channel media id (to show it in the back-office). */
  downloadMedia?(mediaId: string): Promise<DownloadedMedia | null>;
}

/** An incoming webhook HTTP request, as the server received it. */
export interface WebhookRequest {
  rawBody: Buffer;
  headers: Record<string, string | string[] | undefined>;
  /** Full public URL the provider called (needed by some signature schemes). */
  url: string;
}

/** How to read and authenticate one provider's incoming webhook. */
export interface WebhookAdapter {
  readonly name: string;
  /** True when the request really comes from the provider (signature check). */
  verify(req: WebhookRequest): boolean;
  /** Customer messages in the request; throws on an unreadable body. */
  parse(req: WebhookRequest): InboundMessage[];
  /** What to answer the provider once the request is accepted. */
  readonly ack: { contentType: string; body: string };
}
