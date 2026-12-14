import crypto from 'node:crypto';
import { calculateDeliveryAmountPaise, litresToMl, rupeesToPaise } from '@/lib/money';
import { BottleTransaction } from '@/models/BottleTransaction';
import { nextCustomerCode } from '@/models/Counter';
import { Customer } from '@/models/Customer';
import { Delivery } from '@/models/Delivery';
import { MigrationRun } from '@/models/MigrationRun';
import { Payment } from '@/models/Payment';
import {
  legacyDataSchema,
  type LegacyDataPayload,
} from '@/validators/legacy-data.validator';

export interface ValidationReport {
  valid: boolean;
  checksum: string;
  customerCount: number;
  deliveryEntries: number;
  paymentEntries: number;
  duplicateLegacyIds: number[];
  orphanedDeliveryRefs: number;
  orphanedPaymentRefs: number;
  errors: string[];
}

export function computeChecksum(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function validateLegacyPayload(rawText: string): {
  report: ValidationReport;
  payload: LegacyDataPayload | null;
} {
  const checksum = computeChecksum(rawText);
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return {
      payload: null,
      report: {
        valid: false,
        checksum,
        customerCount: 0,
        deliveryEntries: 0,
        paymentEntries: 0,
        duplicateLegacyIds: [],
        orphanedDeliveryRefs: 0,
        orphanedPaymentRefs: 0,
        errors: ['Invalid JSON syntax'],
      },
    };
  }

  const parsed = legacyDataSchema.safeParse(parsedJson);
  if (!parsed.success) {
    return {
      payload: null,
      report: {
        valid: false,
        checksum,
        customerCount: 0,
        deliveryEntries: 0,
        paymentEntries: 0,
        duplicateLegacyIds: [],
        orphanedDeliveryRefs: 0,
        orphanedPaymentRefs: 0,
        errors: parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`),
      },
    };
  }

  const data = parsed.data;
  const seenIds = new Set<number>();
  const duplicateLegacyIds: number[] = [];
  for (const c of data.c) {
    if (seenIds.has(c.id)) duplicateLegacyIds.push(c.id);
    seenIds.add(c.id);
  }

  let deliveryEntries = 0;
  let orphanedDeliveryRefs = 0;
  for (const dayMap of Object.values(data.log)) {
    for (const [custIdStr, delivered] of Object.entries(dayMap)) {
      if (!delivered) continue;
      deliveryEntries += 1;
      if (!seenIds.has(Number(custIdStr))) orphanedDeliveryRefs += 1;
    }
  }

  let paymentEntries = 0;
  let orphanedPaymentRefs = 0;
  for (const monthMap of Object.values(data.paid)) {
    for (const [custIdStr, amount] of Object.entries(monthMap)) {
      if (amount <= 0) continue;
      paymentEntries += 1;
      if (!seenIds.has(Number(custIdStr))) orphanedPaymentRefs += 1;
    }
  }

  const errors: string[] = [];
  if (duplicateLegacyIds.length > 0) {
    errors.push(`Duplicate legacy customer IDs: ${duplicateLegacyIds.join(', ')}`);
  }

  return {
    payload: data,
    report: {
      valid: errors.length === 0,
      checksum,
      customerCount: data.c.length,
      deliveryEntries,
      paymentEntries,
      duplicateLegacyIds,
      orphanedDeliveryRefs,
      orphanedPaymentRefs,
      errors,
    },
  };
}

export async function applyLegacyMigration(
  data: LegacyDataPayload,
  checksum: string,
) {
  const alreadyCompleted = await MigrationRun.findOne({
    checksum,
    status: 'completed',
  }).lean();
  if (alreadyCompleted) {
    return { alreadyMigrated: true, run: alreadyCompleted };
  }

  const runId = `mig-${Date.now()}`;
  const run = await MigrationRun.create({
    runId,
    checksum,
    schemaVersion: '1.0',
    status: 'in_progress',
    startedAt: new Date(),
  });

  let customersImported = 0;
  let deliveriesImported = 0;
  let paymentsImported = 0;
  let bottleOpeningsImported = 0;
  let skipped = 0;

  try {
    const legacyToMongo = new Map<number, { _id: string; qtyMl: number; pricePaise: number }>();

    for (const c of data.c) {
      let existing = await Customer.findOne({ legacyId: c.id }).lean();
      if (!existing) {
        const customerCode = await nextCustomerCode();
        const created = await Customer.create({
          customerCode,
          legacyId: c.id,
          name: c.name,
          phone: /^[6-9][0-9]{9}$/.test(c.phone) ? c.phone : undefined,
          area: c.area,
          dailyQuantityMl: litresToMl(c.qty),
          pricePerLitrePaise: rupeesToPaise(c.price),
          bottleBalance: c.bottles,
          isActive: true,
        });
        existing = created.toObject();
        customersImported += 1;

        if (c.bottles > 0) {
          await BottleTransaction.create({
            customerId: existing._id,
            transactionType: 'adjustment',
            quantity: c.bottles,
            balanceBefore: 0,
            balanceAfter: c.bottles,
            transactionDate: new Date().toISOString().slice(0, 10),
            reason: 'Legacy migration opening bottle balance',
            idempotencyKey: `legacy-bottle-open-${c.id}`,
          });
          bottleOpeningsImported += 1;
        }
      } else {
        skipped += 1;
      }

      legacyToMongo.set(c.id, {
        _id: String(existing._id),
        qtyMl: existing.dailyQuantityMl,
        pricePaise: existing.pricePerLitrePaise,
      });
    }

    for (const [date, dayMap] of Object.entries(data.log)) {
      for (const [custIdStr, delivered] of Object.entries(dayMap)) {
        if (!delivered) continue;
        const mapped = legacyToMongo.get(Number(custIdStr));
        if (!mapped) {
          skipped += 1;
          continue;
        }
        await Delivery.updateOne(
          { customerId: mapped._id, deliveryDate: date },
          {
            $setOnInsert: {
              customerId: mapped._id,
              deliveryDate: date,
              quantityMl: mapped.qtyMl,
              unitPricePaise: mapped.pricePaise,
              amountPaise: calculateDeliveryAmountPaise(mapped.qtyMl, mapped.pricePaise),
              status: 'delivered',
            },
          },
          { upsert: true },
        );
        deliveriesImported += 1;
      }
    }

    for (const [month, monthMap] of Object.entries(data.paid)) {
      for (const [custIdStr, amount] of Object.entries(monthMap)) {
        if (amount <= 0) continue;
        const mapped = legacyToMongo.get(Number(custIdStr));
        if (!mapped) {
          skipped += 1;
          continue;
        }
        const idempotencyKey = `legacy-pay-${month}-${custIdStr}`;
        const exists = await Payment.findOne({ idempotencyKey }).lean();
        if (!exists) {
          await Payment.create({
            customerId: mapped._id,
            amountPaise: rupeesToPaise(amount),
            billingMonth: month,
            paymentDate: `${month}-01`,
            paymentMethod: 'other',
            notes: 'Legacy migration monthly aggregate',
            idempotencyKey,
            status: 'recorded',
          });
          paymentsImported += 1;
        }
      }
    }

    run.status = 'completed';
    run.completedAt = new Date();
    run.counts = {
      customersImported,
      deliveriesImported,
      paymentsImported,
      bottleOpeningsImported,
      skipped,
      errors: 0,
    };
    await run.save();

    return { alreadyMigrated: false, run: run.toObject() };
  } catch (err) {
    run.status = 'failed';
    run.notes = err instanceof Error ? err.message : 'Migration failed';
    await run.save();
    throw err;
  }
}

export async function reconcileLegacyData(data: LegacyDataPayload) {
  const legacyCustomerCount = data.c.length;
  const legacyBottleTotal = data.c.reduce((s, c) => s + (c.bottles || 0), 0);
  const legacyPaidTotalPaise = Object.values(data.paid).reduce(
    (sum, m) => sum + Object.values(m).reduce((s, v) => s + (v > 0 ? rupeesToPaise(v) : 0), 0),
    0,
  );

  const [dbCustomers, dbPayments] = await Promise.all([
    Customer.find({ legacyId: { $exists: true } }).select('bottleBalance').lean(),
    Payment.find({ status: 'recorded', idempotencyKey: { $regex: '^legacy-pay-' } })
      .select('amountPaise')
      .lean(),
  ]);

  const dbCustomerCount = dbCustomers.length;
  const dbBottleTotal = dbCustomers.reduce((s, c) => s + (c.bottleBalance || 0), 0);
  const dbPaidTotalPaise = dbPayments.reduce((s, p) => s + p.amountPaise, 0);

  return {
    customers: { legacy: legacyCustomerCount, db: dbCustomerCount, match: legacyCustomerCount === dbCustomerCount },
    bottles: { legacy: legacyBottleTotal, db: dbBottleTotal, match: legacyBottleTotal === dbBottleTotal },
    paymentsPaise: { legacy: legacyPaidTotalPaise, db: dbPaidTotalPaise, match: legacyPaidTotalPaise === dbPaidTotalPaise },
  };
}
