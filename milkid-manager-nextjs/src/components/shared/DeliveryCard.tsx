'use client';

import { Check, Minus, Milk, Plus } from 'lucide-react';
import type { Customer } from '@/types/milkid';

interface DeliveryCardProps {
  customer: Customer;
  delivered: boolean;
  onToggleDelivery: (id: number, delivered: boolean) => void;
  onUpdateBottle: (id: number, delta: number) => void;
}

export function DeliveryCard({
  customer,
  delivered,
  onToggleDelivery,
  onUpdateBottle,
}: DeliveryCardProps) {
  const bottles = customer.bottles || 0;

  return (
    <div className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
        <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            checked={delivered}
            onChange={e => onToggleDelivery(customer.id, e.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className={`flex h-6 w-6 items-center justify-center rounded-lg border transition-colors ${
              delivered
                ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-600'
                : 'border-stone-300 bg-white dark:border-slate-600 dark:bg-slate-800'
            }`}
          >
            {delivered && <Check className="h-4 w-4 stroke-[3]" />}
          </span>
        </span>
        <span className="min-w-0">
          <span
            className={`block truncate text-sm font-semibold ${
              delivered
                ? 'text-emerald-800 dark:text-emerald-300'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {customer.name}
          </span>
          <span className="block text-xs text-slate-500 dark:text-slate-400">
            {customer.qty} L daily
          </span>
        </span>
      </label>

      <div className="flex shrink-0 items-center gap-1.5">
        <span
          className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"
          title="Glass bottles held"
        >
          <Milk className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
          <span className="tabular-nums">{bottles}</span>
        </span>
        <button
          type="button"
          aria-label={`Return a bottle from ${customer.name}`}
          disabled={bottles <= 0}
          onClick={() => onUpdateBottle(customer.id, -1)}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-slate-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label={`Leave a bottle with ${customer.name}`}
          onClick={() => onUpdateBottle(customer.id, 1)}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-slate-700 hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
