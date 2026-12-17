import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { computeCustomerMonthlyBilling } from '@/lib/calculations/billing';
import { getBusinessMonth } from '@/lib/date';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { Customer } from '@/models/Customer';
import { Delivery } from '@/models/Delivery';
import { Payment } from '@/models/Payment';
import { objectIdSchema } from '@/validators/customer.validator';
import { isoMonthSchema } from '@/validators/date.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ customerId: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    await requireAdmin();
    await connectToDatabase();

    const { customerId } = await context.params;
    const parsedId = objectIdSchema.safeParse(customerId);
    if (!parsedId.success) {
      throw new AppError(400, 'INVALID_ID', 'Invalid customer ID');
    }

    const monthParam = request.nextUrl.searchParams.get('month');
    const parsedMonth = monthParam ? isoMonthSchema.safeParse(monthParam) : undefined;
    if (parsedMonth && !parsedMonth.success) {
      throw new AppError(400, 'INVALID_MONTH', 'Month must be a valid YYYY-MM month');
    }
    const billingMonth = parsedMonth?.success ? parsedMonth.data : getBusinessMonth();

    const customer = await Customer.findById(parsedId.data)
      .select('customerCode name phone area isActive')
      .lean();
    if (!customer) {
      throw new AppError(404, 'NOT_FOUND', 'Customer not found');
    }

    const [deliveries, payments] = await Promise.all([
      Delivery.find({
        customerId: customer._id,
        deliveryDate: { $regex: `^${billingMonth}-` },
        status: 'delivered',
      })
        .sort({ deliveryDate: 1 })
        .lean(),
      Payment.find({
        customerId: customer._id,
        billingMonth,
      })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const billing = computeCustomerMonthlyBilling(deliveries, payments);

    return apiSuccess({
      customer,
      billingMonth,
      billing,
      deliveries,
      payments,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
