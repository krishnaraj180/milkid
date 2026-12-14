import type {
  CostSettings,
  CostSummary,
  Customer,
  MilkidState,
  MonthlyDue,
} from '@/types/milkid';

export const STORAGE_KEY = 'milkid';
export const THEME_STORAGE_KEY = 'milkid_theme';
export const BUSINESS_TIMEZONE = 'Asia/Kolkata';

export function createInitialState(): MilkidState {
  return {
    c: [],
    log: {},
    paid: {},
    cost: {
      feed: 6000,
      labor: 0,
      vet: 500,
      pack: 1500,
      fuel: 1500,
      other: 500,
      liters: 9,
      price: 90,
      yield: 8,
      target: 30,
    },
  };
}

export function normalizeState(value: unknown): MilkidState {
  const defaults = createInitialState();
  if (!value || typeof value !== 'object') return defaults;
  const raw = value as Partial<MilkidState>;
  return {
    c: Array.isArray(raw.c) ? raw.c : defaults.c,
    log: raw.log && typeof raw.log === 'object' ? raw.log : {},
    paid: raw.paid && typeof raw.paid === 'object' ? raw.paid : {},
    cost: { ...defaults.cost, ...(raw.cost && typeof raw.cost === 'object' ? raw.cost : {}) },
  };
}

export const n = (value: unknown): number => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

export const inr = (value: number): string =>
  '₹' + Math.round(value).toLocaleString('en-IN');

export function day(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find(p => p.type === 'year')?.value ?? '1970';
  const month = parts.find(p => p.type === 'month')?.value ?? '01';
  const dayNum = parts.find(p => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${dayNum}`;
}

export function dueOf(state: MilkidState, customer: Customer, month: string): MonthlyDue {
  const litres = Object.entries(state.log).reduce(
    (sum, [date, deliveries]) =>
      date.startsWith(month + '-') && deliveries[customer.id]
        ? sum + n(customer.qty)
        : sum,
    0,
  );
  const bill = litres * n(customer.price);
  const paid = n(state.paid[month]?.[customer.id]);
  return { l: litres, bill, paid, due: bill - paid };
}

export function costSummary(cost: CostSettings): CostSummary {
  const fixed = (['feed', 'labor', 'vet', 'pack', 'fuel', 'other'] as const).reduce(
    (sum, key) => sum + Math.max(0, n(cost[key])),
    0,
  );
  const dailyLitres = Math.max(0, n(cost.liters));
  const sellingPrice = Math.max(0, n(cost.price));
  const cowYield = Math.max(0, n(cost.yield));
  const targetLitres = Math.max(0, n(cost.target));

  const monthlyLitres = dailyLitres * 30;
  const cpl = monthlyLitres > 0 ? fixed / monthlyLitres : 0;
  const profit = sellingPrice * monthlyLitres - fixed;
  const be = sellingPrice > 0 ? fixed / sellingPrice / 30 : 0;
  const cows = cowYield > 0 ? Math.ceil(targetLitres / cowYield) : 0;
  const projectedProfit = monthlyLitres > 0 ? (sellingPrice - cpl) * targetLitres * 30 : 0;

  return { fixed, cpl, profit, be, cows, projectedProfit };
}

export function recordDelivery(
  state: MilkidState,
  date: string,
  id: number,
  delivered: boolean,
): MilkidState {
  return {
    ...state,
    log: {
      ...state.log,
      [date]: { ...state.log[date], [id]: delivered },
    },
  };
}

export function recordPayment(
  state: MilkidState,
  month: string,
  id: number,
  amount: number,
): MilkidState {
  const payments = state.paid[month] || {};
  return {
    ...state,
    paid: {
      ...state.paid,
      [month]: { ...payments, [id]: n(payments[id]) + amount },
    },
  };
}

export function customerHasHistory(state: MilkidState, id: number): boolean {
  const hasDelivery = Object.values(state.log).some(dayLog => dayLog[id] !== undefined);
  const hasPayment = Object.values(state.paid).some(monthLog => (monthLog[id] ?? 0) > 0);
  return hasDelivery || hasPayment;
}
