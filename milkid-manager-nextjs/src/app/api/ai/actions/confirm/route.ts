import mongoose from 'mongoose';
import type { NextRequest } from 'next/server';
import { confirmActionSchema } from '@/lib/ai/voice/intent-registry';
import { AppError, handleApiError } from '@/lib/api-errors';
import { apiSuccess } from '@/lib/api-response';
import { getBusinessDate } from '@/lib/date';
import { connectToDatabase } from '@/lib/db';
import { calculateDeliveryAmountPaise, litresToMl, rupeesToPaise } from '@/lib/money';
import { requireAdmin } from '@/lib/require-admin';
import { AIActionDraft } from '@/models/AIActionDraft';
import { BottleTransaction } from '@/models/BottleTransaction';
import { nextCustomerCode } from '@/models/Counter';
import { Customer } from '@/models/Customer';
import { Delivery } from '@/models/Delivery';
import { Payment } from '@/models/Payment';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin();
    await connectToDatabase();

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new AppError(400, 'BAD_REQUEST', 'Invalid JSON payload');
    }

    const { draftId, customerId: overrideCustomerId } = confirmActionSchema.parse(body);
    const draft = await AIActionDraft.findOne({ draftId });

    if (!draft) throw new AppError(404, 'NOT_FOUND', 'Draft not found');
    if (String(draft.ownerId) !== admin.id) throw new AppError(403, 'FORBIDDEN', 'Unauthorized draft');
    if (draft.status !== 'pending') throw new AppError(409, 'DRAFT_CONSUMED', `Draft is already ${draft.status}`);
    if (draft.expiresAt < new Date()) {
      draft.status = 'expired';
      await draft.save();
      throw new AppError(410, 'DRAFT_EXPIRED', 'Draft has expired');
    }

    const p = draft.payload as Record<string, unknown>;
    const targetCustomerId = overrideCustomerId || (p.customerId as string | undefined);
    const businessDate = (p.date as string) || getBusinessDate();

    if (draft.intent === 'PREPARE_CUSTOMER_CREATION') {
      const customerCode = await nextCustomerCode();
      const created = await Customer.create({
        customerCode,
        name: String(p.customerName || 'Customer'),
        phone: p.phone ? String(p.phone) : undefined,
        area: p.area ? String(p.area) : '',
        dailyQuantityMl: litresToMl(Number(p.quantityLitres) || 1),
        pricePerLitrePaise: rupeesToPaise(Number(p.priceRupees) || 0),
        bottleBalance: 0,
        isActive: true,
      });
      draft.status = 'confirmed';
      await draft.save();
      return apiSuccess({ executed: true, intent: draft.intent, recordId: String(created._id) });
    }

    if (!targetCustomerId) {
      throw new AppError(422, 'MISSING_CUSTOMER', 'Please select a customer before confirming');
    }

    const customer = await Customer.findById(targetCustomerId);
    if (!customer) throw new AppError(404, 'NOT_FOUND', 'Customer not found');

    if (draft.intent === 'PREPARE_DELIVERY_UPDATE') {
      const qtyMl = p.quantityLitres ? litresToMl(Number(p.quantityLitres)) : customer.dailyQuantityMl;
      const amountPaise = calculateDeliveryAmountPaise(qtyMl, customer.pricePerLitrePaise);
      await Delivery.findOneAndUpdate(
        { customerId: customer._id, deliveryDate: businessDate },
        {
          $set: {
            status: 'delivered',
            quantityMl: qtyMl,
            unitPricePaise: customer.pricePerLitrePaise,
            amountPaise,
            deliveredAt: new Date(),
            recordedBy: admin.id,
          },
        },
        { upsert: true, new: true },
      );
    } else if (draft.intent === 'PREPARE_PAYMENT_ENTRY') {
      const amountPaise = rupeesToPaise(Number(p.amountRupees));
      if (amountPaise <= 0) throw new AppError(422, 'INVALID_AMOUNT', 'Invalid payment amount');
      await Payment.create({
        customerId: customer._id,
        amountPaise,
        billingMonth: businessDate.slice(0, 7),
        paymentDate: businessDate,
        paymentMethod: (p.paymentMethod as 'cash' | 'UPI' | 'bank_transfer' | 'other') || 'cash',
        recordedBy: admin.id,
        idempotencyKey: draft.idempotencyKey,
        status: 'recorded',
      });
    } else if (
      draft.intent === 'PREPARE_BOTTLE_ISSUE' ||
      draft.intent === 'PREPARE_BOTTLE_RETURN'
    ) {
      const qty = Number(p.bottleQty) || 1;
      const isReturn = draft.intent === 'PREPARE_BOTTLE_RETURN';
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          const fresh = await Customer.findById(customer._id).session(session);
          if (!fresh) throw new AppError(404, 'NOT_FOUND', 'Customer not found');
          const before = fresh.bottleBalance || 0;
          const after = before + (isReturn ? -qty : qty);
          if (after < 0) {
            throw new AppError(422, 'NEGATIVE_BALANCE', 'Cannot return more bottles than held');
          }
          fresh.bottleBalance = after;
          await fresh.save({ session });
          await BottleTransaction.create(
            [
              {
                customerId: fresh._id,
                transactionType: isReturn ? 'returned' : 'issued',
                quantity: qty,
                balanceBefore: before,
                balanceAfter: after,
                transactionDate: businessDate,
                recordedBy: admin.id,
                idempotencyKey: draft.idempotencyKey,
              },
            ],
            { session },
          );
        });
      } finally {
        await session.endSession();
      }
    }

    draft.status = 'confirmed';
    await draft.save();
    return apiSuccess({ executed: true, intent: draft.intent });
  } catch (err) {
    return handleApiError(err);
  }
}
