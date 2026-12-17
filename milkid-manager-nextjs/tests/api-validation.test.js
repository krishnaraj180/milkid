import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBottleTransactionSchema } from '../src/validators/bottle.validator.ts';
import { createCustomerApiSchema } from '../src/validators/customer.validator.ts';
import { createPaymentApiSchema } from '../src/validators/payment.validator.ts';
import { generateReportSchema } from '../src/validators/report.validator.ts';
import { createExpenseSchema } from '../src/lib/ai/receipts/schemas.ts';
import {
  matchesBottleIdempotency,
  matchesExpenseIdempotency,
  matchesPaymentIdempotency,
} from '../src/lib/idempotency.ts';

const customerId = '0123456789abcdef01234567';

test('payment input rejects negative amounts and impossible dates/months', () => {
  const valid = {
    customerId,
    amountPaise: 10000,
    billingMonth: '2024-02',
    paymentDate: '2024-02-29',
    idempotencyKey: 'payment-key-1',
  };
  assert.equal(createPaymentApiSchema.safeParse(valid).success, true);
  assert.equal(createPaymentApiSchema.safeParse({ ...valid, amountPaise: -1 }).success, false);
  assert.equal(createPaymentApiSchema.safeParse({ ...valid, billingMonth: '2024-13' }).success, false);
  assert.equal(createPaymentApiSchema.safeParse({ ...valid, paymentDate: '2024-02-30' }).success, false);
});

test('customer and bottle input reject fractional or negative transaction values', () => {
  const customer = {
    name: 'Synthetic customer',
    dailyQuantityMl: 1500,
    pricePerLitrePaise: 6000,
  };
  assert.equal(createCustomerApiSchema.safeParse(customer).success, true);
  assert.equal(
    createCustomerApiSchema.safeParse({ ...customer, dailyQuantityMl: 1500.5 }).success,
    false,
  );
  assert.equal(
    createCustomerApiSchema.safeParse({ ...customer, pricePerLitrePaise: -1 }).success,
    false,
  );

  const bottle = {
    customerId,
    transactionType: 'returned',
    quantity: 3,
    idempotencyKey: 'bottle-key-1',
  };
  assert.equal(createBottleTransactionSchema.safeParse(bottle).success, true);
  assert.equal(createBottleTransactionSchema.safeParse({ ...bottle, quantity: -3 }).success, false);
  assert.equal(createBottleTransactionSchema.safeParse({ ...bottle, quantity: 0.5 }).success, false);
});

test('expense and report inputs reject invalid calendar dates', () => {
  const expense = {
    vendorName: 'Synthetic supplier',
    receiptDate: '2024-02-29',
    category: 'Fuel',
    amountPaise: 12500,
    entrySource: 'manual',
    idempotencyKey: 'expense-key-1',
  };
  assert.equal(createExpenseSchema.safeParse(expense).success, true);
  assert.equal(createExpenseSchema.safeParse({ ...expense, receiptDate: '2025-02-29' }).success, false);
  assert.equal(createExpenseSchema.safeParse({ ...expense, amountPaise: -1 }).success, false);

  assert.equal(
    generateReportSchema.safeParse({
      reportType: 'daily_deliveries',
      reportingPeriod: '2024-02-30',
    }).success,
    false,
  );
  assert.equal(
    generateReportSchema.safeParse({
      reportType: 'monthly_billing',
      reportingPeriod: '2024-13',
    }).success,
    false,
  );
});

test('idempotency keys accept exact retries and reject changed transaction details', () => {
  const payment = {
    customerId,
    billingMonth: '2024-02',
    amountPaise: 10000,
    paymentDate: '2024-02-29',
    paymentMethod: 'UPI',
    referenceNumber: 'ref-1',
    notes: 'February payment',
  };
  assert.equal(matchesPaymentIdempotency(payment, payment), true);
  assert.equal(matchesPaymentIdempotency(payment, { ...payment, paymentMethod: 'cash' }), false);

  const expense = {
    vendorName: 'Synthetic supplier',
    receiptDate: '2024-02-29',
    category: 'Fuel',
    amountPaise: 12500,
    entrySource: 'manual',
  };
  assert.equal(matchesExpenseIdempotency(expense, expense), true);
  assert.equal(matchesExpenseIdempotency(expense, { ...expense, amountPaise: 12501 }), false);

  const bottle = {
    customerId,
    transactionType: 'returned',
    quantity: 3,
    reason: 'Container return',
  };
  assert.equal(matchesBottleIdempotency(bottle, bottle), true);
  assert.equal(matchesBottleIdempotency(bottle, { ...bottle, reason: 'Corrected note' }), false);
});
