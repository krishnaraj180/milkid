import type { NextRequest } from 'next/server';
import { handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { getBusinessDate } from '@/lib/date';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { computeDailyDeliverySummary } from '@/lib/summary';
import { Customer } from '@/models/Customer';
import { Delivery } from '@/models/Delivery';
import { deliveryQuerySchema } from '@/validators/delivery.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    await connectToDatabase();

    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = deliveryQuerySchema.parse(params);
    const date = query.date || getBusinessDate();

    const [customers, deliveries] = await Promise.all([
      Customer.find({ isActive: true })
        .select('area dailyQuantityMl bottleBalance')
        .lean(),
      Delivery.find({ deliveryDate: date })
        .select('customerId status quantityMl')
        .lean(),
    ]);

    const summary = computeDailyDeliverySummary(
      date,
      customers.map(c => ({
        _id: String(c._id),
        area: c.area,
        dailyQuantityMl: c.dailyQuantityMl,
        bottleBalance: c.bottleBalance,
      })),
      deliveries.map(d => ({
        customerId: String(d.customerId),
        status: d.status,
        quantityMl: d.quantityMl,
      })),
    );

    return apiSuccess({ summary });
  } catch (err) {
    return handleApiError(err);
  }
}
