'use client';

import type { ReactNode } from 'react';
import { AIAssistant } from '@/components/ai/AIAssistant';
import { MobileNavigation } from '@/components/layout/MobileNavigation';
import { Sidebar } from '@/components/layout/Sidebar';
import { ConnectionStatus } from '@/components/shared/ConnectionStatus';
import { ErrorState } from '@/components/ui/ErrorState';
import { Toast } from '@/components/ui/Toast';
import { useMilkid } from '@/hooks/useMilkid';

export function ManagementShell({ children }: { children: ReactNode }) {
  const { storageError, toast } = useMilkid();

  return (
    <div className="flex min-h-screen bg-[#f8faf8] text-slate-900 md:h-screen md:overflow-hidden">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col pb-20 md:overflow-y-auto md:pb-0">
        <ConnectionStatus />
        {storageError && (
          <div className="mx-auto w-full max-w-5xl px-4 pt-3 md:px-6">
            <ErrorState message="Some browser-only cached data could not be saved. Database-backed business records are stored on the server." />
          </div>
        )}
        <main className="flex-1">{children}</main>
      </div>
      <MobileNavigation />
      <AIAssistant />
      <Toast message={toast} />
    </div>
  );
}
