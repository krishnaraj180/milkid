import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { PDFDocument } from 'pdf-lib';
import { createInitialState, normalizeState, day, dueOf, recordDelivery, recordPayment, costSummary, customerHasHistory } from '../src/lib/milkid.ts';

test('defaults and original storage format are compatible', () => {
  const original = { c: [{ id: 1, qty: 1, price: 90 }], log: {}, paid: {}, cost: { feed: 7000 } };
  const state = normalizeState(original);
  assert.equal(state.c[0].id, 1);
  assert.equal(state.cost.feed, 7000);
  assert.equal(state.cost.price, 90);
});

test('local calendar date is formatted correctly', () => {
  assert.equal(day(new Date(2026, 11, 13, 1, 0)), '2026-12-13');
});

test('delivered litres and accumulated payments yield the correct monthly balance', () => {
  let state = createInitialState();
  const customer = { id: 1, qty: 1.5, price: 90 };
  state = recordDelivery(state, '2026-12-01', 1, true);
  state = recordDelivery(state, '2026-12-02', 1, true);
  state = recordDelivery(state, '2026-12-03', 1, false);
  state = recordDelivery(state, '2026-11-30', 1, true);
  state = recordPayment(state, '2026-12', 1, 100);
  state = recordPayment(state, '2026-12', 1, 50);
  assert.deepEqual(dueOf(state, customer, '2026-12'), { l: 3, bill: 270, paid: 150, due: 120 });
});

test('recording a delivery does not mutate the previous state', () => {
  const before = createInitialState();
  const after = recordDelivery(before, '2026-12-13', 1, true);
  assert.deepEqual(before.log, {});
  assert.equal(after.log['2026-12-13'][1], true);
  assert.equal(recordDelivery(after, '2026-12-13', 1, false).log['2026-12-13'][1], false);
});

test('cost calculations match the default figures', () => {
  const summary = costSummary(createInitialState().cost);
  assert.equal(summary.fixed, 10000);
  assert.equal(summary.profit, 14300);
  assert.equal(summary.cows, 4);
  assert.ok(Math.abs(summary.cpl - 10000 / 270) < 0.00001);
});

test('zero sales still account for fixed expenses', () => {
  const state = createInitialState();
  assert.equal(costSummary({ ...state.cost, liters: 0 }).profit, -10000);
});

test('customerHasHistory detects deliveries and payments', () => {
  const base = createInitialState();
  assert.equal(customerHasHistory(base, 1), false);
  const withDelivery = recordDelivery(base, '2026-12-13', 1, true);
  assert.equal(customerHasHistory(withDelivery, 1), true);
});
import { rupeesToPaise, paiseToRupees, litresToMl, mlToLitres, calculateDeliveryAmountPaise } from '../src/lib/money.ts';
import { getBusinessDate, getBusinessMonth } from '../src/lib/date.ts';
import { calculateBottleBalance, BottleBalanceError } from '../src/lib/calculations/bottles.ts';
import { isoDateSchema, isoMonthSchema } from '../src/validators/date.validator.ts';

test('money and quantity conversions use integer paise and millilitres', () => {
  assert.equal(rupeesToPaise(90), 9000);
  assert.equal(paiseToRupees(9000), 90);
  assert.equal(litresToMl(1.5), 1500);
  assert.equal(mlToLitres(1500), 1.5);
  assert.equal(calculateDeliveryAmountPaise(1500, 9000), 13500);
});

test('getBusinessDate formats Asia/Kolkata date', () => {
  const result = getBusinessDate(new Date('2026-12-13T00:30:00Z'));
  assert.equal(result, '2026-12-13');
});

test('business dates handle leap day and Kolkata month boundaries', () => {
  assert.equal(getBusinessDate(new Date('2024-02-29T18:29:59.999Z')), '2024-02-29');
  assert.equal(getBusinessDate(new Date('2024-02-29T18:30:00.000Z')), '2024-03-01');
  assert.equal(getBusinessMonth(new Date('2024-03-01T00:00:00.000Z')), '2024-03');
  assert.equal(isoDateSchema.safeParse('2024-02-29').success, true);
  assert.equal(isoDateSchema.safeParse('2025-02-29').success, false);
  assert.equal(isoDateSchema.safeParse('2024-04-31').success, false);
  assert.equal(isoMonthSchema.safeParse('2024-12').success, true);
  assert.equal(isoMonthSchema.safeParse('2024-13').success, false);
});
import { computeDailyDeliverySummary } from '../src/lib/summary.ts';

test('computeDailyDeliverySummary calculates scheduled, delivered, pending, and completion %', () => {
  const summary = computeDailyDeliverySummary(
    '2026-12-14',
    [
      { _id: '1', area: 'Anna Nagar', dailyQuantityMl: 1000, bottleBalance: 2 },
      { _id: '2', area: 'Anna Nagar', dailyQuantityMl: 1500, bottleBalance: 1 },
    ],
    [{ customerId: '1', status: 'delivered', quantityMl: 1000 }],
  );
  assert.equal(summary.totalScheduledLitres, 2.5);
  assert.equal(summary.totalDeliveredLitres, 1);
  assert.equal(summary.remainingLitres, 1.5);
  assert.equal(summary.deliveredCount, 1);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.completionPercentage, 50);
  assert.equal(summary.totalBottlesHeld, 3);
});
import { computeCustomerMonthlyBilling } from '../src/lib/calculations/billing.ts';
import { calculateCostAndGrowth } from '../src/lib/calculations/costs.ts';

test('computeCustomerMonthlyBilling preserves mid-month price changes and excludes reversed payments', () => {
  const deliveries = [
    ...Array.from({ length: 10 }, () => ({ quantityMl: 1000, amountPaise: 9000, status: 'delivered' })),
    ...Array.from({ length: 20 }, () => ({ quantityMl: 1000, amountPaise: 10000, status: 'delivered' })),
    { quantityMl: 1000, amountPaise: 10000, status: 'pending' },
  ];
  const payments = [
    { amountPaise: 150000, status: 'recorded' },
    { amountPaise: 50000, status: 'reversed' },
  ];
  const res = computeCustomerMonthlyBilling(deliveries, payments);
  assert.equal(res.totalDeliveredMl, 30000);
  assert.equal(res.totalBilledPaise, 290000);
  assert.equal(res.totalPaidPaise, 150000);
  assert.equal(res.outstandingPaise, 140000);
  assert.equal(res.creditPaise, 0);
  assert.equal(res.paymentStatus, 'partially_paid');
});

test('monthly billing reports partial and full payment balances in integer paise', () => {
  const deliveries = Array.from({ length: 30 }, () => ({
    quantityMl: 1000,
    amountPaise: 6000,
    status: 'delivered',
  }));
  const partial = computeCustomerMonthlyBilling(deliveries, [
    { amountPaise: 100000, status: 'recorded' },
  ]);
  const paid = computeCustomerMonthlyBilling(deliveries, [
    { amountPaise: 180000, status: 'recorded' },
  ]);

  assert.equal(partial.totalBilledPaise, 180000);
  assert.equal(partial.outstandingPaise, 80000);
  assert.equal(partial.paymentStatus, 'partially_paid');
  assert.equal(paid.outstandingPaise, 0);
  assert.equal(paid.paymentStatus, 'paid');
});

test('bottle balance calculation handles issues, returns, and negative-balance rejection', () => {
  const afterIssue = calculateBottleBalance(0, 10, 'issued');
  assert.equal(calculateBottleBalance(afterIssue, 7, 'returned'), 3);
  assert.throws(() => calculateBottleBalance(3, 4, 'returned'), BottleBalanceError);
  assert.throws(() => calculateBottleBalance(3, 0, 'issued'), BottleBalanceError);
});

test('calculateCostAndGrowth handles zero sales and default projections', () => {
  const zeroSales = calculateCostAndGrowth({
    feedPaise: 600000, labourPaise: 0, veterinaryPaise: 50000,
    packagingPaise: 150000, transportPaise: 150000, otherPaise: 50000,
    litresSoldPerDayMl: 0, sellingPricePerLitrePaise: 9000,
    yieldPerCowPerDayMl: 8000, targetLitresPerDayMl: 30000,
  });
  assert.equal(zeroSales.monthlyCostPaise, 1000000);
  assert.equal(zeroSales.costPerLitrePaise, null);
  assert.equal(zeroSales.estimatedMonthlyProfitPaise, -1000000);
  assert.equal(zeroSales.requiredCows, 4);
});
import { legacyDataSchema } from '../src/validators/legacy-data.validator.ts';

test('legacyDataSchema validates and normalizes legacy backup payloads', () => {
  const parsed = legacyDataSchema.parse({
    c: [{ id: 1, name: 'Karthik', phone: '9876543210', area: 'Anna Nagar', qty: 1.5, price: 90, bottles: 2 }],
    log: { '2026-12-13': { '1': true } },
    paid: { '2026-12': { '1': 135 } },
  });
  assert.equal(parsed.c.length, 1);
  assert.equal(parsed.c[0].bottles, 2);
});
import { parseFeatureFlag, getFeatureFlags } from '../src/lib/feature-flags.ts';
import { getAIConfig } from '../src/lib/ai/config.ts';

test('parseFeatureFlag only treats "true" as enabled and defaults to false', () => {
  assert.equal(parseFeatureFlag(undefined), false);
  assert.equal(parseFeatureFlag('false'), false);
  assert.equal(parseFeatureFlag('FALSE'), false);
  assert.equal(parseFeatureFlag('1'), false);
  assert.equal(parseFeatureFlag('true'), true);
  assert.equal(parseFeatureFlag(' TRUE '), true);
});

test('getFeatureFlags disables optional AI features by default', () => {
  const flags = getFeatureFlags();
  assert.equal(flags.forecastEnabled, false);
});

test('getAIConfig treats mixed-case false as an explicit global disable', () => {
  const previous = {
    enabled: process.env.AI_ENABLED,
    provider: process.env.AI_PROVIDER,
    geminiKey: process.env.GEMINI_API_KEY,
  };
  process.env.AI_ENABLED = ' FALSE ';
  process.env.AI_PROVIDER = 'gemini';
  process.env.GEMINI_API_KEY = 'test-key';

  try {
    assert.equal(getAIConfig().enabled, false);
  } finally {
    if (previous.enabled === undefined) delete process.env.AI_ENABLED;
    else process.env.AI_ENABLED = previous.enabled;
    if (previous.provider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = previous.provider;
    if (previous.geminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous.geminiKey;
  }
});
import { buildPdfBuffer } from '../src/lib/pdf-server.ts';
import { detectFileMimeFromSignature } from '../src/lib/ai/receipts/schemas.ts';

test('Final Phase 2: Billing Scenarios A-E (regular, half-litre, skipped, price change, variable qty)', () => {
  // Scenario A: 30 x 1L @ Rs.60 = Rs.1,800
  const scenA = computeCustomerMonthlyBilling(
    Array.from({ length: 30 }, () => ({ quantityMl: 1000, amountPaise: 6000, status: 'delivered' })),
    [],
  );
  assert.equal(scenA.totalBilledPaise, 180000);

  // Scenario B: 30 x 500ml @ Rs.60 = Rs.900
  const scenB = computeCustomerMonthlyBilling(
    Array.from({ length: 30 }, () => ({ quantityMl: 500, amountPaise: 3000, status: 'delivered' })),
    [],
  );
  assert.equal(scenB.totalBilledPaise, 90000);

  // Scenario C: 27 delivered, 3 skipped @ Rs.60 = Rs.1,620
  const scenC = computeCustomerMonthlyBilling(
    [
      ...Array.from({ length: 27 }, () => ({ quantityMl: 1000, amountPaise: 6000, status: 'delivered' })),
      ...Array.from({ length: 3 }, () => ({ quantityMl: 1000, amountPaise: 6000, status: 'skipped' })),
    ],
    [],
  );
  assert.equal(scenC.totalBilledPaise, 162000);

  // Scenario D: 15 @ Rs.60 + 15 @ Rs.65 = Rs.1,875
  const scenD = computeCustomerMonthlyBilling(
    [
      ...Array.from({ length: 15 }, () => ({ quantityMl: 1000, amountPaise: 6000, status: 'delivered' })),
      ...Array.from({ length: 15 }, () => ({ quantityMl: 1000, amountPaise: 6500, status: 'delivered' })),
    ],
    [
      { amountPaise: 100000, status: 'recorded' },
      { amountPaise: 50000, status: 'recorded' },
    ],
  );
  assert.equal(scenD.totalBilledPaise, 187500);
  assert.equal(scenD.totalPaidPaise, 150000);
  assert.equal(scenD.outstandingPaise, 37500);

  // Scenario E: 1L + 1.5L + 0.5L @ Rs.60 = Rs.180
  const scenE = computeCustomerMonthlyBilling(
    [
      { quantityMl: 1000, amountPaise: 6000, status: 'delivered' },
      { quantityMl: 1500, amountPaise: 9000, status: 'delivered' },
      { quantityMl: 500, amountPaise: 3000, status: 'delivered' },
    ],
    [],
  );
  assert.equal(scenE.totalBilledPaise, 18000);
});

test('buildPdfBuffer embeds Tamil and rupee glyph mappings in a valid PDF', async () => {
  const buf = await buildPdfBuffer('பால் அறிக்கை', ['மொத்தம்: ₹1,800', 'Customer: Test']);
  const pdf = await PDFDocument.load(buf);
  const text = buf.toString('latin1');
  const unicodeMaps = [...text.matchAll(/\/ToUnicode\s+(\d+)\s+0\s+R/gu)].map(match => {
    const objectStart = buf.indexOf(Buffer.from(`${match[1]} 0 obj`, 'ascii'));
    const streamStart = buf.indexOf(Buffer.from('stream\n', 'ascii'), objectStart) + 7;
    const streamEnd = buf.indexOf(Buffer.from('\nendstream', 'ascii'), streamStart);
    return inflateSync(buf.subarray(streamStart, streamEnd)).toString('latin1');
  }).join('\n');

  assert.equal(pdf.getPageCount(), 1);
  assert.ok(text.startsWith('%PDF-'));
  assert.ok(text.includes('/ToUnicode'));
  assert.ok(unicodeMaps.includes('0BAA'));
  assert.ok(unicodeMaps.includes('20B9'));
});

test('buildPdfBuffer paginates long reports', async () => {
  const lines = Array.from({ length: 93 }, (_, index) => `Record ${index + 1}`);
  const pdf = await PDFDocument.load(await buildPdfBuffer('MILKID TEST REPORT', lines));
  assert.equal(pdf.getPageCount(), 3);
});

test('Final Phase 2: detectFileMimeFromSignature rejects spoofed or invalid bytes', () => {
  assert.equal(detectFileMimeFromSignature(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.equal(detectFileMimeFromSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), 'image/png');
  assert.equal(detectFileMimeFromSignature(new Uint8Array([0x25, 0x50, 0x44, 0x46])), 'application/pdf');
  assert.equal(detectFileMimeFromSignature(new Uint8Array([0x3c, 0x73, 0x63, 0x72])), null);
});
