'use client';

import { useMilkid } from '@/hooks/useMilkid';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
}

export function PageHeader({ title, subtitle }: PageHeaderProps) {
  const { date } = useMilkid();

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-[#f8f7f3]/90 px-4 py-3 backdrop-blur-md md:px-6 dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/milkid-logo.png"
            alt="Milkid logo"
            className="h-9 w-9 shrink-0 rounded-xl object-cover object-center ring-1 ring-stone-200 md:hidden dark:ring-slate-700"
          />
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 md:text-xl dark:text-slate-100">
              {title}
            </h1>
            {subtitle && (
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          {date && (
            <span className="hidden rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 sm:inline-block">
              {date}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
