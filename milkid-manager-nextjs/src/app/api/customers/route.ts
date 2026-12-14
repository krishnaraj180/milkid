import type { NextRequest } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/db';
import { requireAdmin } from '@/lib/require-admin';
import { nextCustomerCode } from '@/models/Counter';
import { Customer } from '@/models/Customer';
import {
  createCustomerApiSchema,
  customerQuerySchema,
} from '@/validators/customer.validator';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
    await connectToDatabase();

    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const query = customerQuerySchema.parse(params);

    const filter: Record<string, unknown> = {};
    if (query.status === 'active') filter.isActive = true;
    if (query.status === 'inactive') filter.isActive = false;
    if (query.area) filter.area = query.area;
    if (query.search) {
      const rx = new RegExp(escapeRegex(query.search), 'i');
      filter.$or = [{ name: rx }, { customerCode: rx }, { area: rx }, { phone: rx }];
    }

    const skip = (query.page - 1) * query.limit;
    const sortDir = query.sortOrder === 'desc' ? -1 : 1;

    const [items, total, areas] = await Promise.all([
      Customer.find(filter)
        .sort({ [query.sortBy]: sortDir, _id: 1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      Customer.countDocuments(filter),
      Customer.distinct('area', { area: { $ne: '' } }),
    ]);

    return apiSuccess({
      items,
      areas: (areas as string[]).filter(Boolean).sort(),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdmin();
    await connectToDatabase();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }

    const input = createCustomerApiSchema.parse(body);
    const warnings: string[] = [];

    if (input.phone) {
      const existingPhone = await Customer.findOne({ phone: input.phone }).lean();
      if (existingPhone) {
        warnings.push(
          `Phone number ${input.phone} is already used by ${existingPhone.name} (${existingPhone.customerCode}).`,
        );
      }
    }

    const customerCode = await nextCustomerCode();
    const created = await Customer.create({
      customerCode,
      name: input.name,
      phone: input.phone || undefined,
      area: input.area,
      dailyQuantityMl: input.dailyQuantityMl,
      pricePerLitrePaise: input.pricePerLitrePaise,
      bottleBalance: 0,
      isActive: true,
    });

    return apiSuccess({ customer: created, warnings }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
