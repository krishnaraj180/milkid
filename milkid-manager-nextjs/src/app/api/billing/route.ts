import type { NextRequest } from 'next/server';
import { handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { computeCustomerMonthlyBilling } from '@/lib/calculations/billing';
import { getBusinessMonth } from '@/lib/date';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { Customer } from '@/models/Customer';
import { Delivery } from '@/models/Delivery';
import { Payment } from '@/models/Payment';
import { billingQuerySchema } from '@/validators/billing.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    await connectToDatabase();

    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = billingQuerySchema.parse(params);
    const billingMonth = query.month || getBusinessMonth();

    const [customers, deliveries, payments] = await Promise.all([
      Customer.find({})
        .select('customerCode name phone area isActive')
        .sort({ name: 1 })
        .lean(),
      Delivery.find({
        deliveryDate: { $regex: `^${billingMonth}-` },
        status: 'delivered',
      })
        .select('customerId quantityMl amountPaise status')
        .lean(),
      Payment.find({
        billingMonth,
        status: 'recorded',
      })
        .select('customerId amountPaise status')
        .lean(),
    ]);

    const deliveriesByCustomer = new Map<string, typeof deliveries>();
    for (const d of deliveries) {
      const key = String(d.customerId);
      const list = deliveriesByCustomer.get(key) ?? [];
      list.push(d);
      deliveriesByCustomer.set(key, list);
    }

    const paymentsByCustomer = new Map<string, typeof payments>();
    for (const p of payments) {
      const key = String(p.customerId);
      const list = paymentsByCustomer.get(key) ?? [];
      list.push(p);
      paymentsByCustomer.set(key, list);
    }

    const allRows = customers
      .map(c => {
        const id = String(c._id);
        const custDeliveries = deliveriesByCustomer.get(id) ?? [];
        const custPayments = paymentsByCustomer.get(id) ?? [];
        const billing = computeCustomerMonthlyBilling(custDeliveries, custPayments);

        // Include active customers, or inactive customers with historical activity this month.
        if (!c.isActive && billing.totalDeliveredMl === 0 && billing.totalPaidPaise === 0) {
          return null;
        }

        return {
          customerId: id,
          customerCode: c.customerCode,
          name: c.name,
          phone: c.phone ?? '',
          area: c.area ?? '',
          isActive: c.isActive,
          ...billing,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null);

    // Compute full-dataset summary before pagination/filtering.
    let totalDeliveredMl = 0;
    let totalBilledPaise = 0;
    let totalPaidPaise = 0;
    let totalOutstandingPaise = 0;
    let totalCreditPaise = 0;
    let paidCustomerCount = 0;
    let partiallyPaidCustomerCount = 0;
    let unpaidCustomerCount = 0;

    for (const r of allRows) {
      totalDeliveredMl += r.totalDeliveredMl;
      totalBilledPaise += r.totalBilledPaise;
      totalPaidPaise += r.totalPaidPaise;
      totalOutstandingPaise += r.outstandingPaise;
      totalCreditPaise += r.creditPaise;
      if (r.paymentStatus === 'paid' || r.paymentStatus === 'credit') paidCustomerCount += 1;
      else if (r.paymentStatus === 'partially_paid') partiallyPaidCustomerCount += 1;
      else if (r.paymentStatus === 'unpaid') unpaidCustomerCount += 1;
    }

    const areas = [...new Set(allRows.map(r => r.area).filter(Boolean))].sort();
    const q = query.search.toLowerCase();
    const filtered = allRows.filter(r => {
      const matchesSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.customerCode.toLowerCase().includes(q) ||
        r.area.toLowerCase().includes(q) ||
        r.phone.includes(q);
      const matchesArea = !query.area || r.area === query.area;
      const matchesStatus =
        query.paymentStatus === 'all' || r.paymentStatus === query.paymentStatus;
      return matchesSearch && matchesArea && matchesStatus;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / query.limit));
    const start = (query.page - 1) * query.limit;
    const items = filtered.slice(start, start + query.limit);

    return apiSuccess({
      summary: {
        billingMonth,
        totalCustomers: allRows.length,
        totalDeliveredMl,
        totalBilledPaise,
        totalPaidPaise,
        totalOutstandingPaise,
        totalCreditPaise,
        paidCustomerCount,
        partiallyPaidCustomerCount,
        unpaidCustomerCount,
      },
      areas,
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
