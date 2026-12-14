import { apiRequest } from '@/lib/api-client';
import type { DeliveryChannelStatus, ReportType } from '@/models/Report';

export interface CommunicationSettingsRecord {
  ownerName: string;
  email: string;
  whatsappNumber: string;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
}

export interface ReportRecord {
  _id: string;
  reportId: string;
  reportType: ReportType;
  reportingPeriod: string;
  fileName: string;
  fileSize: number;
  generatedAt: string;
  emailDeliveryStatus: DeliveryChannelStatus;
  whatsappDeliveryStatus: DeliveryChannelStatus;
}

export const reportService = {
  getSettings(): Promise<{ settings: CommunicationSettingsRecord }> {
    return apiRequest('/api/settings/communication');
  },

  updateSettings(
    payload: CommunicationSettingsRecord,
  ): Promise<{ settings: CommunicationSettingsRecord }> {
    return apiRequest('/api/settings/communication', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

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

  retry(id: string): Promise<{ report: ReportRecord }> {
    return apiRequest(`/api/reports/${id}/retry`, {
      method: 'POST',
    });
  },
};
