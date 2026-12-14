export type BillingPaymentStatus =
  | 'unpaid'
  | 'partially_paid'
  | 'paid'
  | 'credit'
  | 'no_charges';

export interface CustomerBillingSummary {
  totalDeliveredMl: number;
  totalBilledPaise: number;
  totalPaidPaise: number;
  netBalancePaise: number;
  outstandingPaise: number;
  creditPaise: number;
  paymentStatus: BillingPaymentStatus;
}

export function computeCustomerMonthlyBilling(
  deliveries: Array<{ quantityMl: number; amountPaise: number; status: string }>,
  payments: Array<{ amountPaise: number; status: string }>,
): CustomerBillingSummary {
  let totalDeliveredMl = 0;
  let totalBilledPaise = 0;

  for (const d of deliveries) {
    if (d.status !== 'delivered') continue;
    totalDeliveredMl += d.quantityMl;
    totalBilledPaise += d.amountPaise;
  }

  let totalPaidPaise = 0;
  for (const p of payments) {
    if (p.status !== 'recorded') continue;
    totalPaidPaise += p.amountPaise;
  }

  const netBalancePaise = totalBilledPaise - totalPaidPaise;
  const outstandingPaise = Math.max(0, netBalancePaise);
  const creditPaise = Math.max(0, -netBalancePaise);

  let paymentStatus: BillingPaymentStatus = 'no_charges';
  if (totalBilledPaise === 0 && totalPaidPaise === 0) {
    paymentStatus = 'no_charges';
  } else if (creditPaise > 0) {
    paymentStatus = 'credit';
  } else if (outstandingPaise === 0 && totalBilledPaise > 0) {
    paymentStatus = 'paid';
  } else if (totalPaidPaise > 0 && outstandingPaise > 0) {
    paymentStatus = 'partially_paid';
  } else if (outstandingPaise > 0) {
    paymentStatus = 'unpaid';
  }

  return {
    totalDeliveredMl,
    totalBilledPaise,
    totalPaidPaise,
    netBalancePaise,
    outstandingPaise,
    creditPaise,
    paymentStatus,
  };
}
