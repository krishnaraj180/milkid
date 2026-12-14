'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  customerHasHistory,
  day,
  n,
  recordDelivery,
  recordPayment,
} from '@/lib/milkid';
import { localStorageService } from '@/services/storage';
import type { CostSettings, Customer, MilkidState, ThemeMode } from '@/types/milkid';

export interface NewCustomerInput {
  name: string;
  phone: string;
  area: string;
  qty: number;
  price: number;
}

interface MilkidContextValue {
  state: MilkidState | null;
  date: string;
  month: string;
  theme: ThemeMode;
  storageError: boolean;
  toast: string;
  toggleTheme: () => void;
  showToast: (message: string) => void;
  addCustomer: (input: NewCustomerInput) => void;
  removeCustomer: (id: number) => 'deleted' | 'deactivated';
  reactivateCustomer: (id: number) => void;
  updateBottle: (id: number, delta: number) => void;
  updateDelivery: (id: number, delivered: boolean) => void;
  markAllDelivered: (delivered: boolean) => void;
  updatePayment: (id: number, amount: number) => void;
  updateCost: (key: keyof CostSettings, value: number) => void;
}

const MilkidContext = createContext<MilkidContextValue | null>(null);

export function MilkidProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<MilkidState | null>(null);
  const [date, setDate] = useState<string>('');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [storageError, setStorageError] = useState<boolean>(false);
  const [toast, setToast] = useState<string>('');
  const initialized = useRef(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast(current => (current === message ? '' : current));
    }, 2400);
  }, []);

  useEffect(() => {
    const loaded = localStorageService.load();
    setState(loaded);
    setDate(day());

    const savedTheme = localStorageService.loadTheme();
    if (savedTheme) {
      setTheme(savedTheme);
      document.documentElement.classList.toggle('dark', savedTheme === 'dark');
    } else if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      setTheme('dark');
      document.documentElement.classList.add('dark');
    }

    initialized.current = true;

    const timer = window.setInterval(() => setDate(day()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!initialized.current || !state) return;
    const ok = localStorageService.save(state);
    setStorageError(!ok);
  }, [state]);

  const toggleTheme = useCallback(() => {
    setTheme(prev => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      localStorageService.saveTheme(next);
      return next;
    });
  }, []);

  const addCustomer = useCallback(
    (input: NewCustomerInput) => {
      const newCustomer: Customer = {
        id: Date.now(),
        name: input.name.trim(),
        phone: input.phone.trim(),
        area: input.area.trim(),
        qty: input.qty,
        price: input.price,
        bottles: 0,
        active: true,
      };
      setState(prev => (prev ? { ...prev, c: [...prev.c, newCustomer] } : prev));
      showToast(`${newCustomer.name} added`);
    },
    [showToast],
  );

  const removeCustomer = useCallback(
    (id: number): 'deleted' | 'deactivated' => {
      const hasHistory = state ? customerHasHistory(state, id) : false;
      const outcome: 'deleted' | 'deactivated' = hasHistory ? 'deactivated' : 'deleted';
      setState(prev => {
        if (!prev) return prev;
        if (hasHistory) {
          return {
            ...prev,
            c: prev.c.map(c => (c.id === id ? { ...c, active: false } : c)),
          };
        }
        return { ...prev, c: prev.c.filter(c => c.id !== id) };
      });
      showToast(
        outcome === 'deactivated'
          ? 'Customer deactivated (history preserved)'
          : 'Customer removed',
      );
      return outcome;
    },
    [state, showToast],
  );

  const reactivateCustomer = useCallback(
    (id: number) => {
      setState(prev =>
        prev
          ? { ...prev, c: prev.c.map(c => (c.id === id ? { ...c, active: true } : c)) }
          : prev,
      );
      showToast('Customer reactivated');
    },
    [showToast],
  );

  const updateBottle = useCallback((id: number, delta: number) => {
    setState(prev =>
      prev
        ? {
            ...prev,
            c: prev.c.map(c =>
              c.id === id ? { ...c, bottles: Math.max(0, n(c.bottles) + delta) } : c,
            ),
          }
        : prev,
    );
  }, []);

  const updateDelivery = useCallback(
    (id: number, delivered: boolean) => {
      if (!date) return;
      setState(prev => (prev ? recordDelivery(prev, date, id, delivered) : prev));
    },
    [date],
  );

  const markAllDelivered = useCallback(
    (delivered: boolean) => {
      if (!date) return;
      setState(prev => {
        if (!prev) return prev;
        let next = prev;
        for (const c of prev.c) {
          if (c.active === false) continue;
          next = recordDelivery(next, date, c.id, delivered);
        }
        return next;
      });
      showToast(delivered ? 'All active customers marked delivered' : 'Cleared today’s deliveries');
    },
    [date, showToast],
  );

  const updatePayment = useCallback(
    (id: number, amount: number) => {
      if (!date) return;
      const month = date.slice(0, 7);
      setState(prev => (prev ? recordPayment(prev, month, id, amount) : prev));
      showToast('Payment recorded');
    },
    [date, showToast],
  );

  const updateCost = useCallback((key: keyof CostSettings, value: number) => {
    setState(prev =>
      prev ? { ...prev, cost: { ...prev.cost, [key]: Math.max(0, value) } } : prev,
    );
  }, []);

  const month = date ? date.slice(0, 7) : '';

  return (
    <MilkidContext.Provider
      value={{
        state,
        date,
        month,
        theme,
        storageError,
        toast,
        toggleTheme,
        showToast,
        addCustomer,
        removeCustomer,
        reactivateCustomer,
        updateBottle,
        updateDelivery,
        markAllDelivered,
        updatePayment,
        updateCost,
      }}
    >
      {children}
    </MilkidContext.Provider>
  );
}

export function useMilkid(): MilkidContextValue {
  const ctx = useContext(MilkidContext);
  if (!ctx) throw new Error('useMilkid must be used within a MilkidProvider');
  return ctx;
}
