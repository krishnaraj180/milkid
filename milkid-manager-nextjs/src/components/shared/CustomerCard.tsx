'use client';

import { MapPin, Milk, Phone, RotateCcw, Trash2 } from 'lucide-react';
import { inr } from '@/lib/milkid';
import type { Customer } from '@/types/milkid';
import { Button } from '@/components/ui/Button';

interface CustomerCardProps {
  customer: Customer;
  onRequestDelete: (customer: Customer) => void;
  onReactivate: (id: number) => void;
}

export function CustomerCard({
  customer,
  onRequestDelete,
  onReactivate,
}: CustomerCardProps) {
  const isInactive = customer.active === false;

  return (
    <div
      className={`flex flex-col justify-between gap-3 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center ${
        isInactive
          ? 'border-stone-200 bg-stone-50/70 opacity-75 dark:border-slate-800 dark:bg-slate-900/50'
          : 'border-stone-200 bg-white dark:border-slate-800 dark:bg-slate-900'
      }`}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
            {customer.name}
          </h3>
          {isInactive && (
            <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
              Inactive
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Milk className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            {customer.qty} L/day · {inr(customer.price)}/L
          </span>
          {customer.area && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {customer.area}
            </span>
          )}
          {customer.phone && (
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3.5 w-3.5" />
              {customer.phone}
            </span>
          )}
          <span>Bottles: {customer.bottles || 0}</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {isInactive ? (
          <Button variant="secondary" onClick={() => onReactivate(customer.id)}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reactivate
          </Button>
        ) : (
          <Button variant="danger" onClick={() => onRequestDelete(customer)}>
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </Button>
        )}
      </div>
    </div>
  );
}
