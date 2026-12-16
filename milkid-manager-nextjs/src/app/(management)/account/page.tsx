import { AccountSecurity } from '@/components/auth/AccountSecurity';
import { requireAdmin } from '@/lib/require-admin';

export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const admin = await requireAdmin();
  return <AccountSecurity email={admin.email} />;
}
