import { apiRequest } from '@/lib/api-client';

export interface PaymentRecord {
  _id: string;
  customerId: string;
  amountPaise: number;
  billingMonth: string;
  paymentDate: string;
  paymentMethod: 'cash' | 'UPI' | 'bank_transfer' | 'other';
  referenceNumber?: string;
  notes?: string;
  status: 'recorded' | 'reversed';
  createdAt: string;
}

export const paymentService = {
  list(params: { customerId?: string; month?: string }): Promise<{ items: PaymentRecord[] }> {
    const qs = new URLSearchParams();
    if (params.customerId) qs.set('customerId', params.customerId);
    if (params.month) qs.set('month', params.month);
    return apiRequest(`/api/payments?${qs.toString()}`);
  },

  record(payload: {
    customerId: string;
    billingMonth: string;
    amountPaise: number;
    paymentDate: string;
    paymentMethod: 'cash' | 'UPI' | 'bank_transfer' | 'other';
    referenceNumber?: string;
    notes?: string;
    idempotencyKey: string;
    confirmOverpayment?: boolean;
  }): Promise<{ payment: PaymentRecord }> {
    return apiRequest('/api/payments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  reverse(id: string, reason: string): Promise<{ payment: PaymentRecord }> {
    return apiRequest(`/api/payments/${id}/reverse`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
};
