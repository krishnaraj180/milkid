'use client';

import { Moon, Sun } from 'lucide-react';
import { useMilkid } from '@/hooks/useMilkid';

export function ThemeToggle() {
  const { theme, toggleTheme } = useMilkid();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:bg-stone-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
    >
      {theme === 'dark' ? (
        <>
          <Sun className="h-3.5 w-3.5 text-emerald-400" />
          <span>Light</span>
        </>
      ) : (
        <>
          <Moon className="h-3.5 w-3.5 text-emerald-700" />
          <span>Dark</span>
        </>
      )}
    </button>
  );
}
