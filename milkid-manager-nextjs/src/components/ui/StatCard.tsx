import type { ReactNode } from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  tone?: 'default' | 'emerald' | 'danger';
  icon?: ReactNode;
}

const toneClasses = {
  default: 'text-slate-900 dark:text-slate-100',
  emerald: 'text-emerald-700 dark:text-emerald-400',
  danger: 'text-rose-600 dark:text-rose-400',
};

export function StatCard({
  label,
  value,
  subtext,
  tone = 'default',
  icon,
}: StatCardProps) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          {label}
        </span>
        {icon && <span className="text-emerald-700 dark:text-emerald-400">{icon}</span>}
      </div>
      <div className={`mt-1.5 text-2xl font-bold tabular-nums ${toneClasses[tone]}`}>
        {value}
      </div>
      {subtext && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtext}</p>
      )}
    </div>
  );
}
