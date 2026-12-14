import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { ManagementShell } from '@/components/layout/ManagementShell';
import { AppError } from '@/lib/api-errors';
import { requireAdmin } from '@/lib/require-admin';

export const dynamic = 'force-dynamic';

export default async function ManagementLayout({ children }: { children: ReactNode }) {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof AppError && (error.status === 401 || error.status === 403)) {
      redirect('/login');
    }
    throw error;
  }

  return <ManagementShell>{children}</ManagementShell>;
}
