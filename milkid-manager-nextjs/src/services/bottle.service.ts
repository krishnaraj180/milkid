import { apiRequest } from '@/lib/api-client';

export interface BottleTransactionResponse {
  customerId: string;
  transactionId: string;
  balanceBefore: number;
  balanceAfter: number;
  transactionDate: string;
  createdAt: string;
}

export const bottleService = {
  record(payload: {
    customerId: string;
    transactionType: 'issued' | 'returned';
    quantity: number;
    idempotencyKey: string;
  }): Promise<BottleTransactionResponse> {
    return apiRequest<BottleTransactionResponse>('/api/bottles', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
