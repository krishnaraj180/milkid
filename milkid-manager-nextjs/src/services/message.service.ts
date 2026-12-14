import { apiRequest } from '@/lib/api-client';

export interface MessageTemplateRecord {
  _id: string;
  templateKey: string;
  title: string;
  language: 'en' | 'ta';
  content: string;
  updatedAt: string;
}

export const messageService = {
  list(): Promise<{ items: MessageTemplateRecord[] }> {
    return apiRequest<{ items: MessageTemplateRecord[] }>('/api/messages');
  },

  update(id: string, content: string): Promise<{ template: MessageTemplateRecord }> {
    return apiRequest(`/api/messages/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    });
  },

  reset(id: string): Promise<{ template: MessageTemplateRecord }> {
    return apiRequest(`/api/messages/${id}/reset`, {
      method: 'POST',
    });
  },
};
