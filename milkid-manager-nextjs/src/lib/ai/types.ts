export type AILanguage = 'auto' | 'en' | 'ta' | 'tanglish';

export interface BusinessMetric {
  label: string;
  value: string;
}

export interface BusinessInsight {
  title: string;
  explanation: string;
  severity: 'info' | 'warning';
  href: string;
}

export interface BusinessAIResponse {
  requestId: string;
  answer: string;
  language: 'en' | 'ta' | 'tanglish';
  status: 'success' | 'partial' | 'error';
  metrics?: BusinessMetric[];
  toolsUsed?: string[];
  generatedAt: string;
}
