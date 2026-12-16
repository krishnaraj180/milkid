import { createInitialState, normalizeState, STORAGE_KEY } from '@/lib/milkid';
import type { MilkidState, StorageService } from '@/types/milkid';

export const localStorageService: StorageService = {
  load(): MilkidState {
    if (typeof window === 'undefined') return createInitialState();
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      return normalizeState(JSON.parse(raw));
    } catch {
      return createInitialState();
    }
  },

  save(state: MilkidState): boolean {
    if (typeof window === 'undefined') return false;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  },
};
