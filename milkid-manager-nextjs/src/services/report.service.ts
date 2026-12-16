import { apiRequest } from '@/lib/api-client';
import type { ReportType } from '@/models/Report';

export interface ReportRecord {
  _id: string;
  reportId: string;
  reportType: ReportType;
  reportingPeriod: string;
  fileName: string;
  fileSize: number;
  generatedAt: string;
}

export const reportService = {
  listReports(): Promise<{ items: ReportRecord[] }> {
    return apiRequest('/api/reports');
  },

  generate(payload: {
    reportType: ReportType;
    reportingPeriod: string;
    idempotencyKey?: string;
  }): Promise<{ report: ReportRecord }> {
    return apiRequest('/api/reports/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
