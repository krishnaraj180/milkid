import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { getBusinessDate } from '@/lib/date';
import { connectToDatabase } from '@/lib/db';
import { calculateDeliveryAmountPaise } from '@/lib/money';
import { requireAdmin } from '@/lib/require-admin';
import { computeDailyDeliverySummary } from '@/lib/summary';
import { Customer } from '@/models/Customer';
import { Delivery } from '@/models/Delivery';
import {
  deliveryQuerySchema,
  upsertDeliverySchema,
} from '@/validators/delivery.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    await connectToDatabase();

    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = deliveryQuerySchema.parse(params);
    const date = query.date || getBusinessDate();

    const customerFilter: Record<string, unknown> = { isActive: true };
    if (query.area) customerFilter.area = query.area;
    if (query.customerId) customerFilter._id = query.customerId;

    const deliveryFilter: Record<string, unknown> = { deliveryDate: date };
    if (query.customerId) deliveryFilter.customerId = query.customerId;

    const [customers, deliveries] = await Promise.all([
      Customer.find(customerFilter)
        .select('customerCode name phone area dailyQuantityMl pricePerLitrePaise bottleBalance isActive')
        .sort({ area: 1, name: 1 })
        .lean(),
      Delivery.find(deliveryFilter).lean(),
    ]);

    const deliveryMap = new Map(deliveries.map(d => [String(d.customerId), d]));

    let items = customers.map(c => {
      const rec = deliveryMap.get(String(c._id));
      return {
        customer: c,
        delivery: rec ?? null,
        status: rec?.status ?? 'pending',
      };
    });

    if (query.status) {
      items = items.filter(item => item.status === query.status);
    }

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

    return apiSuccess({ date, items, summary });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    await connectToDatabase();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }

    const input = upsertDeliverySchema.parse(body);
    const customer = await Customer.findById(input.customerId).lean();
    if (!customer) {
      throw new AppError(404, 'NOT_FOUND', 'Customer not found');
    }
    if (!customer.isActive) {
      throw new AppError(409, 'CUSTOMER_INACTIVE', 'Cannot record delivery for an inactive customer');
    }

    const existing = await Delivery.findOne({
      customerId: customer._id,
      deliveryDate: input.date,
    }).lean();

    // Preserve historical quantity and unit price snapshot if record already exists.
    const quantityMl = existing ? existing.quantityMl : customer.dailyQuantityMl;
    const unitPricePaise = existing ? existing.unitPricePaise : customer.pricePerLitrePaise;
    const amountPaise =
      input.status === 'delivered'
        ? calculateDeliveryAmountPaise(quantityMl, unitPricePaise)
        : 0;

    const delivery = await Delivery.findOneAndUpdate(
      { customerId: customer._id, deliveryDate: input.date },
      {
        $set: {
          status: input.status,
          quantityMl,
          unitPricePaise,
          amountPaise,
          deliveredAt: input.status === 'delivered' ? new Date() : undefined,
          recordedBy: admin.id,
        },
      },
      { new: true, upsert: true, runValidators: true },
    ).lean();

    return apiSuccess({ delivery });
  } catch (err) {
    return handleApiError(err);
  }
}
