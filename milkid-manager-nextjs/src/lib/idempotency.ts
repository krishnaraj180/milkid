export interface PaymentIdempotencyPayload {
  customerId: string | { toString(): string };
  billingMonth: string;
  amountPaise: number;
  paymentDate: string;
  paymentMethod?: string;
  referenceNumber?: string;
  notes?: string;
}

export function matchesPaymentIdempotency(
  existing: PaymentIdempotencyPayload,
  requested: PaymentIdempotencyPayload,
): boolean {
  return (
    String(existing.customerId) === requested.customerId &&
    existing.billingMonth === requested.billingMonth &&
    existing.amountPaise === requested.amountPaise &&
    existing.paymentDate === requested.paymentDate &&
    (existing.paymentMethod ?? 'cash') === requested.paymentMethod &&
    existing.referenceNumber === requested.referenceNumber &&
    existing.notes === requested.notes
  );
}

export interface ExpenseIdempotencyPayload {
  vendorName: string;
  receiptNumber?: string;
  receiptDate: string;
  category: string;
  amountPaise: number;
  entrySource: string;
  receiptHash?: string;
  notes?: string;
}

export function matchesExpenseIdempotency(
  existing: ExpenseIdempotencyPayload,
  requested: ExpenseIdempotencyPayload,
): boolean {
  return (
    existing.vendorName === requested.vendorName &&
    existing.receiptNumber === requested.receiptNumber &&
    existing.receiptDate === requested.receiptDate &&
    existing.category === requested.category &&
    existing.amountPaise === requested.amountPaise &&
    existing.entrySource === requested.entrySource &&
    existing.receiptHash === requested.receiptHash &&
    existing.notes === requested.notes
  );
}

export interface BottleIdempotencyPayload {
  customerId: string | { toString(): string };
  transactionType: string;
  quantity: number;
  reason?: string;
}

export function matchesBottleIdempotency(
  existing: BottleIdempotencyPayload,
  requested: BottleIdempotencyPayload,
): boolean {
  return (
    String(existing.customerId) === requested.customerId &&
    existing.transactionType === requested.transactionType &&
    existing.quantity === requested.quantity &&
    existing.reason === requested.reason
  );
}
