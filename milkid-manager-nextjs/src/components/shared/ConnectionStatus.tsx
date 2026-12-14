'use client';

import { WifiOff } from 'lucide-react';
import { useConnectionStatus } from '@/hooks/useConnectionStatus';

export function ConnectionStatus() {
  const online = useConnectionStatus();
  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 bg-amber-600 px-4 py-1.5 text-xs font-semibold text-white"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>You are offline. Changes cannot be saved until your connection returns.</span>
    </div>
  );
}
