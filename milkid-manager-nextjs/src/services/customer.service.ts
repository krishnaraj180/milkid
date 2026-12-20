import { apiRequest } from '@/lib/api-client';

export interface CustomerRecord {
  _id: string;
  customerCode: string;
  name: string;
  phone?: string;
  area?: string;
  dailyQuantityMl: number;
  pricePerLitrePaise: number;
  bottleBalance: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerListResponse {
  items: CustomerRecord[];
  areas: string[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateCustomerPayload {
  name: string;
  phone?: string;
  area?: string;
  dailyQuantityMl: number;
  pricePerLitrePaise: number;
}

export interface UpdateCustomerPayload {
  name?: string;
  phone?: string;
  area?: string;
  dailyQuantityMl?: number;
  pricePerLitrePaise?: number;
  isActive?: boolean;
}

export const customerService = {
  list(params: {
    search?: string;
    area?: string;
    status?: 'all' | 'active' | 'inactive';
    page?: number;
    limit?: number;
  }): Promise<CustomerListResponse> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.area) qs.set('area', params.area);
    if (params.status) qs.set('status', params.status);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return apiRequest<CustomerListResponse>(`/api/customers?${qs.toString()}`);
  },

  create(payload: CreateCustomerPayload): Promise<{ customer: CustomerRecord; warnings: string[] }> {
    return apiRequest('/api/customers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  update(id: string, payload: UpdateCustomerPayload): Promise<{ customer: CustomerRecord }> {
    return apiRequest(`/api/customers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deactivate(id: string): Promise<{ customer: CustomerRecord; deactivated: boolean }> {
    return apiRequest(`/api/customers/${id}`, {
      method: 'DELETE',
    });
  },

  permanentlyDelete(id: string): Promise<{ customer: CustomerRecord; deleted: boolean }> {
    return apiRequest(`/api/customers/${id}?permanent=true`, {
      method: 'DELETE',
    });
  },
};
