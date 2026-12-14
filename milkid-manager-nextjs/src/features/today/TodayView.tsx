'use client';

import { CalendarCheck, Check, Download, Minus, Milk, Plus, RefreshCw, Search, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/Input';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatCard } from '@/components/ui/StatCard';
import { useMilkid } from '@/hooks/useMilkid';
import { getBusinessDate } from '@/lib/date';
import { inr } from '@/lib/milkid';
import { mlToLitres, paiseToRupees } from '@/lib/money';
import { buildPdfBlob } from '@/lib/pdf';
import type { DailyDeliverySummary } from '@/lib/summary';
import { billingService, type BillingSummary } from '@/services/billing.service';
import { bottleService } from '@/services/bottle.service';
import { deliveryService, type DailyDeliveryItem } from '@/services/delivery.service';

type ViewPeriod = 'daily' | 'weekly' | 'monthly';

function getWeekDates(anchorDate: string): string[] {
  const base = new Date(`${anchorDate}T00:00:00Z`);
  const dayOfWeek = base.getUTCDay(); // 0 = Sun
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(base);
  monday.setUTCDate(base.getUTCDate() + mondayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

export function TodayView() {
  const { showToast } = useMilkid();
  const [period, setPeriod] = useState<ViewPeriod>('daily');
  const [selectedDate, setSelectedDate] = useState(() => getBusinessDate());
  const [date, setDate] = useState('');
  const [items, setItems] = useState<DailyDeliveryItem[]>([]);
  const [summary, setSummary] = useState<DailyDeliverySummary | null>(null);
  const [weeklySummaries, setWeeklySummaries] = useState<
    Array<DailyDeliverySummary & { revenuePaise: number }>
  >([]);
  const [monthlySummary, setMonthlySummary] = useState<BillingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [pendingIds, setPendingIds] = useState<Record<string, boolean>>({});

  const loadDaily = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (period === 'daily') {
        const res = await deliveryService.getDaily(selectedDate);
        setDate(res.date);
        setItems(res.items);
        setSummary(res.summary);
      } else if (period === 'weekly') {
        const weekDates = getWeekDates(selectedDate);
        const results = await Promise.all(weekDates.map(d => deliveryService.getDaily(d)));
        setWeeklySummaries(
          results.map(r => ({
            ...r.summary,
            revenuePaise: r.items.reduce(
              (sum, i) => sum + (i.status === 'delivered' ? i.delivery?.amountPaise ?? 0 : 0),
              0,
            ),
          })),
        );
      } else {
        const month = selectedDate.slice(0, 7);
        const res = await billingService.list({ month, limit: 1 });
        setMonthlySummary(res.summary);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load management data');
    } finally {
      setLoading(false);
    }
  }, [period, selectedDate]);

  useEffect(() => {
    loadDaily();
    const onFocusOrOnline = () => {
      if (document.visibilityState === 'visible') {
        const today = getBusinessDate();
        setSelectedDate(prev => (prev !== today && period === 'daily' ? prev : prev));
        loadDaily();
      }
    };
    window.addEventListener('online', onFocusOrOnline);
    document.addEventListener('visibilitychange', onFocusOrOnline);
    return () => {
      window.removeEventListener('online', onFocusOrOnline);
      document.removeEventListener('visibilitychange', onFocusOrOnline);
    };
  }, [loadDaily, period]);

  async function handleToggleDelivery(customerId: string, checked: boolean) {
    if (!date || pendingIds[customerId]) return;
    const nextStatus = checked ? 'delivered' : 'pending';
    const previousItems = items;

    setPendingIds(prev => ({ ...prev, [customerId]: true }));
    setItems(prev =>
      prev.map(item =>
        item.customer._id === customerId ? { ...item, status: nextStatus } : item,
      ),
    );

    try {
      await deliveryService.setStatus({ customerId, date, status: nextStatus });
      const refreshed = await deliveryService.getDaily(date);
      setItems(refreshed.items);
      setSummary(refreshed.summary);
    } catch (err) {
      setItems(previousItems);
      showToast(err instanceof Error ? err.message : 'Failed to update delivery');
    } finally {
      setPendingIds(prev => ({ ...prev, [customerId]: false }));
    }
  }

  async function handleBottle(customerId: string, type: 'issued' | 'returned') {
    if (pendingIds[customerId]) return;
    setPendingIds(prev => ({ ...prev, [customerId]: true }));
    try {
      const res = await bottleService.record({
        customerId,
        transactionType: type,
        quantity: 1,
        idempotencyKey: crypto.randomUUID(),
      });
      setItems(prev =>
        prev.map(item =>
          item.customer._id === customerId
            ? { ...item, customer: { ...item.customer, bottleBalance: res.balanceAfter } }
            : item,
        ),
      );
      showToast(type === 'issued' ? 'Bottle issued' : 'Bottle returned');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update bottle balance');
    } finally {
      setPendingIds(prev => ({ ...prev, [customerId]: false }));
    }
  }

  const q = query.trim().toLowerCase();
  const visible = q
    ? items.filter(
        item =>
          item.customer.name.toLowerCase().includes(q) ||
          (item.customer.area || '').toLowerCase().includes(q),
      )
    : items;

  const areas = [...new Set(visible.map(i => i.customer.area || 'Unassigned Area'))].sort();

  const dailyRevenuePaise = items.reduce(
    (sum, i) => sum + (i.status === 'delivered' ? i.delivery?.amountPaise ?? 0 : 0),
    0,
  );
  const weeklyRevenuePaise = weeklySummaries.reduce((sum, d) => sum + d.revenuePaise, 0);

  function handleDownloadPdf() {
    let title = '';
    let fileName = '';
    let lines: string[] = [];

    if (period === 'daily' && summary) {
      title = `Milkid Manager - Daily Report (${selectedDate})`;
      fileName = `milkid-daily-${selectedDate}.pdf`;
      lines = [
        `Scheduled: ${summary.totalScheduledLitres}L | Delivered: ${summary.totalDeliveredLitres}L | Revenue: Rs.${paiseToRupees(dailyRevenuePaise)}`,
        `Stops: ${summary.deliveredCount}/${summary.totalCustomers} (${summary.completionPercentage}%)`,
        '------------------------------------------------------------------------',
        'Customer | Area | Litres | Status | Bottles',
        ...items.map(
          i =>
            `${i.customer.name} | ${i.customer.area || '-'} | ${mlToLitres(i.customer.dailyQuantityMl)}L | ${i.status} | ${i.customer.bottleBalance}`,
        ),
      ];
    } else if (period === 'weekly' && weeklySummaries.length) {
      title = `Milkid Manager - Weekly Report (Week of ${selectedDate})`;
      fileName = `milkid-weekly-${selectedDate}.pdf`;
      lines = [
        `Weekly Revenue: Rs.${paiseToRupees(weeklyRevenuePaise)} | Delivered: ${weeklySummaries.reduce((s, d) => s + d.totalDeliveredLitres, 0)}L`,
        '------------------------------------------------------------------------',
        'Date | Stops | Delivered | Revenue',
        ...weeklySummaries.map(
          d =>
            `${d.date} | ${d.deliveredCount}/${d.totalCustomers} | ${d.totalDeliveredLitres}L | Rs.${paiseToRupees(d.revenuePaise)}`,
        ),
      ];
    } else if (period === 'monthly' && monthlySummary) {
      title = `Milkid Manager - Monthly Report (${monthlySummary.billingMonth})`;
      fileName = `milkid-monthly-${monthlySummary.billingMonth}.pdf`;
      lines = [
        `Delivered Milk: ${mlToLitres(monthlySummary.totalDeliveredMl)}L`,
        `Monthly Revenue (Billed): Rs.${paiseToRupees(monthlySummary.totalBilledPaise)}`,
        `Collected: Rs.${paiseToRupees(monthlySummary.totalPaidPaise)}`,
        `Outstanding: Rs.${paiseToRupees(monthlySummary.totalOutstandingPaise)}`,
      ];
    } else {
      return;
    }

    const blob = buildPdfBlob(title, lines);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${fileName}`);
  }

  return (
    <>
      <PageHeader
        title="Delivery Management"
        subtitle={`Selected date: ${selectedDate} (Asia/Kolkata)`}
      />
      <div className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
            {(['daily', 'weekly', 'monthly'] as const).map(p => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  period === p
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-600 hover:bg-stone-100'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              aria-label="Select business date"
              value={selectedDate}
              onChange={e => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            />
            <Button variant="secondary" onClick={loadDaily} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="secondary" onClick={handleDownloadPdf} disabled={loading}>
              <Download className="h-4 w-4" />
              Download PDF
            </Button>
          </div>
        </div>

        {loading && !summary && !weeklySummaries.length && !monthlySummary ? (
          <LoadingSkeleton />
        ) : error ? (
          <ErrorState message={error} />
        ) : period === 'weekly' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <StatCard
                label="Weekly Revenue"
                value={inr(paiseToRupees(weeklyRevenuePaise))}
                tone="emerald"
              />
              <StatCard
                label="Weekly Delivered"
                value={`${weeklySummaries.reduce((s, d) => s + d.totalDeliveredLitres, 0)} L`}
              />
              <StatCard
                label="Weekly Stops"
                value={weeklySummaries.reduce((s, d) => s + d.deliveredCount, 0)}
              />
            </div>
            <div className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white px-4 py-2 shadow-xs">
              {weeklySummaries.map(daySum => (
                <div key={daySum.date} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{daySum.date}</p>
                    <p className="text-xs text-slate-500">
                      {daySum.deliveredCount}/{daySum.totalCustomers} stops · {daySum.totalDeliveredLitres} L ·{' '}
                      <b className="text-emerald-700">{inr(paiseToRupees(daySum.revenuePaise))}</b>
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                      {daySum.completionPercentage}%
                    </span>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setSelectedDate(daySum.date);
                        setPeriod('daily');
                      }}
                    >
                      View Day
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : period === 'monthly' && monthlySummary ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Month" value={monthlySummary.billingMonth} />
            <StatCard label="Delivered Milk" value={`${mlToLitres(monthlySummary.totalDeliveredMl)} L`} tone="emerald" />
            <StatCard label="Monthly Revenue" value={inr(paiseToRupees(monthlySummary.totalBilledPaise))} tone="emerald" />
            <StatCard label="Collected" value={inr(paiseToRupees(monthlySummary.totalPaidPaise))} />
          </div>
        ) : (
          <>
            {summary && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard
                  label="Scheduled Milk"
                  value={`${summary.totalScheduledLitres} L`}
                  subtext={`${summary.totalDeliveredLitres} L delivered`}
                  icon={<Milk className="h-4 w-4" />}
                />
                <StatCard
                  label="Delivered"
                  value={summary.deliveredCount}
                  tone="emerald"
                  icon={<CalendarCheck className="h-4 w-4" />}
                />
                <StatCard
                  label="Pending"
                  value={summary.pendingCount}
                  tone={summary.pendingCount > 0 ? 'danger' : 'default'}
                  icon={<Users className="h-4 w-4" />}
                />
                <StatCard
                  label="Daily Revenue"
                  value={inr(paiseToRupees(dailyRevenuePaise))}
                  tone="emerald"
                  subtext={`${summary.deliveredCount} of ${summary.totalCustomers} stops (${summary.completionPercentage}%)`}
                />
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  type="search"
                  placeholder="Search customer or area…"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  aria-label="Search customers"
                  className="pl-9"
                />
              </div>
              <Button variant="secondary" onClick={loadDaily} disabled={loading}>
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>

            {!items.length ? (
              <EmptyState
                icon={<Users className="h-8 w-8" />}
                title="No active customers yet"
                description="Add customers in the Customers tab to start tracking daily deliveries."
              />
            ) : !visible.length ? (
              <EmptyState
                icon={<Search className="h-8 w-8" />}
                title="No matching customers"
                description="Try a different name or area filter."
              />
            ) : (
              <div className="space-y-4">
                {areas.map(area => {
                  const stops = visible.filter(
                    i => (i.customer.area || 'Unassigned Area') === area,
                  );
                  const areaLitres = stops.reduce(
                    (sum, i) => sum + mlToLitres(i.customer.dailyQuantityMl),
                    0,
                  );
                  const dailyRevenuePaise = items.reduce(
    (sum, i) => sum + (i.status === 'delivered' ? i.delivery?.amountPaise ?? 0 : 0),
    0,
  );
  const weeklyRevenuePaise = weeklySummaries.reduce((sum, d) => sum + d.revenuePaise, 0);

  function handleDownloadPdf() {
    let title = '';
    let fileName = '';
    let lines: string[] = [];

    if (period === 'daily' && summary) {
      title = `Milkid Manager - Daily Report (${selectedDate})`;
      fileName = `milkid-daily-${selectedDate}.pdf`;
      lines = [
        `Scheduled: ${summary.totalScheduledLitres}L | Delivered: ${summary.totalDeliveredLitres}L | Revenue: Rs.${paiseToRupees(dailyRevenuePaise)}`,
        `Stops: ${summary.deliveredCount}/${summary.totalCustomers} (${summary.completionPercentage}%)`,
        '------------------------------------------------------------------------',
        'Customer | Area | Litres | Status | Bottles',
        ...items.map(
          i =>
            `${i.customer.name} | ${i.customer.area || '-'} | ${mlToLitres(i.customer.dailyQuantityMl)}L | ${i.status} | ${i.customer.bottleBalance}`,
        ),
      ];
    } else if (period === 'weekly' && weeklySummaries.length) {
      title = `Milkid Manager - Weekly Report (Week of ${selectedDate})`;
      fileName = `milkid-weekly-${selectedDate}.pdf`;
      lines = [
        `Weekly Revenue: Rs.${paiseToRupees(weeklyRevenuePaise)} | Delivered: ${weeklySummaries.reduce((s, d) => s + d.totalDeliveredLitres, 0)}L`,
        '------------------------------------------------------------------------',
        'Date | Stops | Delivered | Revenue',
        ...weeklySummaries.map(
          d =>
            `${d.date} | ${d.deliveredCount}/${d.totalCustomers} | ${d.totalDeliveredLitres}L | Rs.${paiseToRupees(d.revenuePaise)}`,
        ),
      ];
    } else if (period === 'monthly' && monthlySummary) {
      title = `Milkid Manager - Monthly Report (${monthlySummary.billingMonth})`;
      fileName = `milkid-monthly-${monthlySummary.billingMonth}.pdf`;
      lines = [
        `Delivered Milk: ${mlToLitres(monthlySummary.totalDeliveredMl)}L`,
        `Monthly Revenue (Billed): Rs.${paiseToRupees(monthlySummary.totalBilledPaise)}`,
        `Collected: Rs.${paiseToRupees(monthlySummary.totalPaidPaise)}`,
        `Outstanding: Rs.${paiseToRupees(monthlySummary.totalOutstandingPaise)}`,
      ];
    } else {
      return;
    }

    const blob = buildPdfBlob(title, lines);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${fileName}`);
  }

  return (
                    <section key={area} className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Route: {area}
                        </h2>
                        <span className="text-xs font-semibold text-slate-500">
                          {stops.length} stops · {areaLitres} L
                        </span>
                      </div>
                      <div className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white px-4 py-2 shadow-xs">
                        {stops.map(({ customer, status }) => {
                          const delivered = status === 'delivered';
                          const busy = !!pendingIds[customer._id];
                          const dailyRevenuePaise = items.reduce(
    (sum, i) => sum + (i.status === 'delivered' ? i.delivery?.amountPaise ?? 0 : 0),
    0,
  );
  const weeklyRevenuePaise = weeklySummaries.reduce((sum, d) => sum + d.revenuePaise, 0);

  function handleDownloadPdf() {
    let title = '';
    let fileName = '';
    let lines: string[] = [];

    if (period === 'daily' && summary) {
      title = `Milkid Manager - Daily Report (${selectedDate})`;
      fileName = `milkid-daily-${selectedDate}.pdf`;
      lines = [
        `Scheduled: ${summary.totalScheduledLitres}L | Delivered: ${summary.totalDeliveredLitres}L | Revenue: Rs.${paiseToRupees(dailyRevenuePaise)}`,
        `Stops: ${summary.deliveredCount}/${summary.totalCustomers} (${summary.completionPercentage}%)`,
        '------------------------------------------------------------------------',
        'Customer | Area | Litres | Status | Bottles',
        ...items.map(
          i =>
            `${i.customer.name} | ${i.customer.area || '-'} | ${mlToLitres(i.customer.dailyQuantityMl)}L | ${i.status} | ${i.customer.bottleBalance}`,
        ),
      ];
    } else if (period === 'weekly' && weeklySummaries.length) {
      title = `Milkid Manager - Weekly Report (Week of ${selectedDate})`;
      fileName = `milkid-weekly-${selectedDate}.pdf`;
      lines = [
        `Weekly Revenue: Rs.${paiseToRupees(weeklyRevenuePaise)} | Delivered: ${weeklySummaries.reduce((s, d) => s + d.totalDeliveredLitres, 0)}L`,
        '------------------------------------------------------------------------',
        'Date | Stops | Delivered | Revenue',
        ...weeklySummaries.map(
          d =>
            `${d.date} | ${d.deliveredCount}/${d.totalCustomers} | ${d.totalDeliveredLitres}L | Rs.${paiseToRupees(d.revenuePaise)}`,
        ),
      ];
    } else if (period === 'monthly' && monthlySummary) {
      title = `Milkid Manager - Monthly Report (${monthlySummary.billingMonth})`;
      fileName = `milkid-monthly-${monthlySummary.billingMonth}.pdf`;
      lines = [
        `Delivered Milk: ${mlToLitres(monthlySummary.totalDeliveredMl)}L`,
        `Monthly Revenue (Billed): Rs.${paiseToRupees(monthlySummary.totalBilledPaise)}`,
        `Collected: Rs.${paiseToRupees(monthlySummary.totalPaidPaise)}`,
        `Outstanding: Rs.${paiseToRupees(monthlySummary.totalOutstandingPaise)}`,
      ];
    } else {
      return;
    }

    const blob = buildPdfBlob(title, lines);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${fileName}`);
  }

  return (
                            <div
                              key={customer._id}
                              className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                            >
                              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                                <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
                                  <input
                                    type="checkbox"
                                    checked={delivered}
                                    disabled={busy}
                                    onChange={e =>
                                      handleToggleDelivery(customer._id, e.target.checked)
                                    }
                                    className="peer sr-only"
                                  />
                                  <span
                                    aria-hidden="true"
                                    className={`flex h-6 w-6 items-center justify-center rounded-lg border transition-colors ${
                                      delivered
                                        ? 'border-emerald-700 bg-emerald-700 text-white'
                                        : 'border-stone-300 bg-white'
                                    }`}
                                  >
                                    {delivered && <Check className="h-4 w-4 stroke-[3]" />}
                                  </span>
                                </span>
                                <span className="min-w-0">
                                  <span
                                    className={`block truncate text-sm font-semibold ${
                                      delivered ? 'text-emerald-800' : 'text-slate-900'
                                    }`}
                                  >
                                    {customer.name}
                                  </span>
                                  <span className="block text-xs text-slate-500">
                                    {mlToLitres(customer.dailyQuantityMl)} L ·{' '}
                                    {delivered ? 'Delivered' : 'Pending'}
                                  </span>
                                </span>
                              </label>

                              <div className="flex shrink-0 items-center gap-1.5">
                                <span
                                  className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1 text-xs font-semibold text-slate-700"
                                  title="Glass bottles held"
                                >
                                  <Milk className="h-3.5 w-3.5 text-emerald-700" />
                                  <span className="tabular-nums">{customer.bottleBalance}</span>
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Return a bottle from ${customer.name}`}
                                  disabled={busy || customer.bottleBalance <= 0}
                                  onClick={() => handleBottle(customer._id, 'returned')}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-slate-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Leave a bottle with ${customer.name}`}
                                  disabled={busy}
                                  onClick={() => handleBottle(customer._id, 'issued')}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-slate-700 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
