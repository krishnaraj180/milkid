export type AIProviderName = 'gemini' | 'groq';

export interface AIConfig {
  enabled: boolean;
  provider: AIProviderName;
  model: string;
  apiKey: string;
  timeoutMs: number;
  maxToolCalls: number;
  maxOutputTokens: number;
  dailyRequestLimit: number;
}

export function getAIConfig(): AIConfig {
  const explicitDisabled = process.env.AI_ENABLED?.trim().toLowerCase() === 'false';
  const provider: AIProviderName =
    process.env.AI_PROVIDER === 'groq' || (!process.env.GEMINI_API_KEY && process.env.GROQ_API_KEY)
      ? 'groq'
      : 'gemini';
  const apiKey =
    provider === 'groq'
      ? process.env.GROQ_API_KEY || ''
      : process.env.GEMINI_API_KEY || '';
  const defaultModel =
    provider === 'groq' ? 'llama-3.3-70b-versatile' : 'gemini-2.5-flash';

  return {
    enabled: !explicitDisabled && Boolean(apiKey),
    provider,
    model: process.env.AI_MODEL || defaultModel,
    apiKey,
    timeoutMs: Number(process.env.AI_REQUEST_TIMEOUT_MS) || 20_000,
    maxToolCalls: Math.min(10, Number(process.env.AI_MAX_TOOL_CALLS) || 5),
    maxOutputTokens: Number(process.env.AI_MAX_OUTPUT_TOKENS) || 1000,
    dailyRequestLimit: Number(process.env.AI_DAILY_REQUEST_LIMIT) || 100,
  };
}
