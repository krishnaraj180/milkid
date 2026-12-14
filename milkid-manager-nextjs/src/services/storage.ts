import { createInitialState, normalizeState, STORAGE_KEY, THEME_STORAGE_KEY } from '@/lib/milkid';
import type { MilkidState, StorageService, ThemeMode } from '@/types/milkid';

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

  loadTheme(): ThemeMode | null {
    if (typeof window === 'undefined') return null;
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'dark' || saved === 'light' ? saved : null;
    } catch {
      return null;
    }
  },

  saveTheme(theme: ThemeMode): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors for theme preference
    }
  },
};
