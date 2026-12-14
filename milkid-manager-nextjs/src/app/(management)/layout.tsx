import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { ManagementShell } from '@/components/layout/ManagementShell';
import { requireAdmin } from '@/lib/require-admin';

export const dynamic = 'force-dynamic';

export default async function ManagementLayout({ children }: { children: ReactNode }) {
  try {
    await requireAdmin();
  } catch {
    redirect('/login');
  }

  return <ManagementShell>{children}</ManagementShell>;
}
