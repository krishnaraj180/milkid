import { apiRequest } from '@/lib/api-client';
import type { BillingPaymentStatus } from '@/lib/calculations/billing';

export interface BillingCustomerRow {
  customerId: string;
  customerCode: string;
  name: string;
  phone: string;
  area: string;
  isActive: boolean;
  totalDeliveredMl: number;
  totalBilledPaise: number;
  totalPaidPaise: number;
  netBalancePaise: number;
  outstandingPaise: number;
  creditPaise: number;
  paymentStatus: BillingPaymentStatus;
}

export interface BillingSummary {
  billingMonth: string;
  totalCustomers: number;
  totalDeliveredMl: number;
  totalBilledPaise: number;
  totalPaidPaise: number;
  totalOutstandingPaise: number;
  totalCreditPaise: number;
  paidCustomerCount: number;
  partiallyPaidCustomerCount: number;
  unpaidCustomerCount: number;
}

export interface BillingListResponse {
  summary: BillingSummary;
  areas: string[];
  items: BillingCustomerRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const billingService = {
  list(params: {
    month?: string;
    search?: string;
    area?: string;
    paymentStatus?: string;
    page?: number;
    limit?: number;
  }): Promise<BillingListResponse> {
    const qs = new URLSearchParams();
    if (params.month) qs.set('month', params.month);
    if (params.search) qs.set('search', params.search);
    if (params.area) qs.set('area', params.area);
    if (params.paymentStatus && params.paymentStatus !== 'all') {
      qs.set('paymentStatus', params.paymentStatus);
    }
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return apiRequest<BillingListResponse>(`/api/billing?${qs.toString()}`);
  },
};
