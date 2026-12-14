import { apiRequest } from '@/lib/api-client';
import type { DailyDeliverySummary } from '@/lib/summary';
import type { CustomerRecord } from './customer.service';

export type DeliveryStatus = 'pending' | 'delivered' | 'skipped';

export interface DeliveryRecord {
  _id: string;
  customerId: string;
  deliveryDate: string;
  quantityMl: number;
  unitPricePaise: number;
  amountPaise: number;
  status: DeliveryStatus;
  deliveredAt?: string;
}

export interface DailyDeliveryItem {
  customer: CustomerRecord;
  delivery: DeliveryRecord | null;
  status: DeliveryStatus;
}

export interface DailyDeliveryResponse {
  date: string;
  items: DailyDeliveryItem[];
  summary: DailyDeliverySummary;
}

export const deliveryService = {
  getDaily(date?: string): Promise<DailyDeliveryResponse> {
    const qs = date ? `?date=${encodeURIComponent(date)}` : '';
    return apiRequest<DailyDeliveryResponse>(`/api/deliveries${qs}`);
  },

  setStatus(payload: {
    customerId: string;
    date: string;
    status: DeliveryStatus;
  }): Promise<{ delivery: DeliveryRecord }> {
    return apiRequest('/api/deliveries', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
};
