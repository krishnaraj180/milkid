export type ThemeMode = 'light' | 'dark';

export interface Customer {
  id: number;
  name: string;
  phone: string;
  area: string;
  qty: number;
  price: number;
  bottles: number;
  active?: boolean;
}

export interface CostSettings {
  feed: number;
  labor: number;
  vet: number;
  pack: number;
  fuel: number;
  other: number;
  liters: number;
  price: number;
  yield: number;
  target: number;
}

export type DeliveryLog = Record<string, Record<number, boolean>>;
export type PaymentLog = Record<string, Record<number, number>>;

export interface MilkidState {
  c: Customer[];
  log: DeliveryLog;
  paid: PaymentLog;
  cost: CostSettings;
}

export interface MonthlyDue {
  l: number;
  bill: number;
  paid: number;
  due: number;
}

export interface CostSummary {
  fixed: number;
  cpl: number;
  profit: number;
  be: number;
  cows: number;
  projectedProfit: number;
}

export interface MessageTemplate {
  id: string;
  title: string;
  text: string;
}

export interface StorageService {
  load(): MilkidState;
  save(state: MilkidState): boolean;
  loadTheme(): ThemeMode | null;
  saveTheme(theme: ThemeMode): void;
}
