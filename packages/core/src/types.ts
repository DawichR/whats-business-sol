export const ConversationState = {
  New: 'NEW',
  Menu: 'MENU',
  QuoteType: 'QUOTE_TYPE',
  AwaitingData: 'AWAITING_DATA',
  WithAgent: 'WITH_AGENT',
} as const;

export type ConversationState = (typeof ConversationState)[keyof typeof ConversationState];

export type CaseReason =
  | 'Cotización Vehículo – Ley'
  | 'Cotización Vehículo – Semifull'
  | 'Cotización Vehículo – Full'
  | 'Cotización Salud'
  | 'Renovación'
  | 'Reclamo'
  | 'Consulta';

export interface Session {
  state: ConversationState;
  reason?: CaseReason | undefined;
  /** Epoch milliseconds of the last processed message. */
  updatedAt?: number | undefined;
}

export interface IncomingMessage {
  text: string;
  hasMedia: boolean;
  /** Epoch milliseconds; defaults to Date.now(). */
  now?: number;
}

export interface AgentNotice {
  reason: CaseReason | undefined;
  /** true when the customer writes again after the case was handed to the agent. */
  followUp: boolean;
}

export interface FlowResult {
  replies: string[];
  session: Session;
  agentNotice?: AgentNotice;
}

export interface FlowOptions {
  /** Hours without activity after which the menu is shown again. Default 12. */
  resetAfterHours?: number;
  texts?: Partial<BotTexts>;
}

export interface BotTexts {
  menu: string;
  quoteType: string;
  askVehicleDocs: string;
  askHealthDocs: string;
  askPolicy: string;
  askClaim: string;
  askQuestion: string;
  thanks: string;
  invalidOption: string;
}
