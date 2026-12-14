import { apiRequest } from '@/lib/api-client';
import type { CalculatedCostMetrics, CostSettingsInput } from '@/lib/calculations/costs';

export interface CostSettingsRecord extends CostSettingsInput {
  _id: string;
  updatedAt: string;
}

export interface CostsResponse {
  settings: CostSettingsRecord;
  calculations: CalculatedCostMetrics;
}

export const costService = {
  get(): Promise<CostsResponse> {
    return apiRequest<CostsResponse>('/api/costs');
  },

  update(payload: CostSettingsInput): Promise<CostsResponse> {
    return apiRequest<CostsResponse>('/api/costs', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
};
