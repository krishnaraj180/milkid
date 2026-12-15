import { computeCustomerMonthlyBilling } from '@/lib/calculations/billing';
import { getBusinessDate, getBusinessMonth } from '@/lib/date';
import { connectToDatabase } from '@/lib/db';
import { getFeatureFlags } from '@/lib/feature-flags';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { paiseToRupees } from '@/lib/money';
import { requireAdmin } from '@/lib/require-admin';
import type { BusinessInsight } from '@/lib/ai/types';
import { Customer } from '@/models/Customer';
import { Delivery } from '@/models/Delivery';
import { Payment } from '@/models/Payment';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdmin();
    if (!getFeatureFlags().aiInsightsEnabled) {
      throw new AppError(403, 'FEATURE_DISABLED', 'AI Insights are disabled');
    }
    await connectToDatabase();

    const today = getBusinessDate();
    const month = getBusinessMonth();

    const [activeCustomers, todayDeliveries, monthDeliveries, monthPayments] =
      await Promise.all([
        Customer.find({ isActive: true }).select('bottleBalance').lean(),
        Delivery.find({ deliveryDate: today, status: 'delivered' }).select('_id').lean(),
        Delivery.find({ deliveryDate: { $regex: `^${month}-` }, status: 'delivered' })
          .select('quantityMl amountPaise status')
          .lean(),
        Payment.find({ billingMonth: month, status: 'recorded' })
          .select('amountPaise status')
          .lean(),
      ]);

    const insights: BusinessInsight[] = [];
    const pendingCount = Math.max(0, activeCustomers.length - todayDeliveries.length);
    if (pendingCount > 0) {
      insights.push({
        title: 'Pending deliveries today',
        explanation: `${pendingCount} scheduled deliveries remain pending for ${today}.`,
        severity: 'warning',
        href: '/today',
      });
    }

    const billing = computeCustomerMonthlyBilling(monthDeliveries, monthPayments);
    if (billing.outstandingPaise > 0) {
      insights.push({
        title: 'Outstanding monthly payments',
        explanation: `₹${paiseToRupees(billing.outstandingPaise).toLocaleString('en-IN')} is pending collection for ${month}.`,
        severity: 'warning',
        href: '/money',
      });
    }

    const totalBottles = activeCustomers.reduce((s, c) => s + (c.bottleBalance || 0), 0);
    if (totalBottles > 0) {
      insights.push({
        title: 'Glass bottles with customers',
        explanation: `${totalBottles} reusable glass bottles are currently held by active customers.`,
        severity: 'info',
        href: '/today',
      });
    }

    return apiSuccess({ insights, generatedAt: new Date().toISOString() });
  } catch (err) {
    return handleApiError(err);
  }
}
