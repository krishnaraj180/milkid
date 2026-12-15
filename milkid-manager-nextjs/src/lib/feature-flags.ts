export interface FeatureFlags {
  aiAssistantEnabled: boolean;
  aiInsightsEnabled: boolean;
  voiceEnabled: boolean;
  receiptScannerEnabled: boolean;
  forecastEnabled: boolean;
}

export function parseFeatureFlag(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === 'true';
}

export function getFeatureFlags(): FeatureFlags {
  return {
    aiAssistantEnabled:
      parseFeatureFlag(process.env.AI_ASSISTANT_ENABLED) ||
      parseFeatureFlag(process.env.AI_ENABLED),
    aiInsightsEnabled: parseFeatureFlag(process.env.AI_INSIGHTS_ENABLED),
    voiceEnabled: parseFeatureFlag(process.env.VOICE_ENABLED),
    receiptScannerEnabled: parseFeatureFlag(process.env.RECEIPT_SCANNER_ENABLED),
    forecastEnabled: parseFeatureFlag(process.env.FORECAST_ENABLED),
  };
}
