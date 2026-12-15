export type VoiceIntent =
  | 'PREPARE_DELIVERY_UPDATE'
  | 'PREPARE_PAYMENT_ENTRY'
  | 'PREPARE_BOTTLE_ISSUE'
  | 'PREPARE_BOTTLE_RETURN'
  | 'PREPARE_CUSTOMER_CREATION'
  | 'UNKNOWN_INTENT';

export interface CustomerMatch {
  id: string;
  customerCode: string;
  name: string;
  area: string;
  bottleBalance: number;
}

export interface VoiceCommandResult {
  requestId: string;
  transcript: string;
  intent: VoiceIntent;
  extractedFields: Record<string, unknown>;
  missingFields: string[];
  customerMatches: CustomerMatch[];
  requiresClarification: boolean;
  requiresConfirmation: boolean;
  draftId?: string;
  summaryText: string;
}
