'use client';

import { Download, History, IndianRupee, MessageCircle, Search, Wallet } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Input } from '@/components/ui/Input';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatCard } from '@/components/ui/StatCard';
import { useMilkid } from '@/hooks/useMilkid';
import { getBusinessDate, getBusinessMonth } from '@/lib/date';
import { inr } from '@/lib/milkid';
import { mlToLitres, paiseToRupees, rupeesToPaise } from '@/lib/money';
import { buildPdfBlob } from '@/lib/pdf';
import {
  billingService,
  type BillingCustomerRow,
  type BillingSummary,
} from '@/services/billing.service';
import { paymentService, type PaymentRecord } from '@/services/payment.service';

const STATUS_LABELS: Record<BillingCustomerRow['paymentStatus'], { text: string; cls: string }> = {
  paid: { text: 'Paid', cls: 'bg-emerald-50 text-emerald-700' },
  partially_paid: { text: 'Partially paid', cls: 'bg-amber-50 text-amber-700' },
  unpaid: { text: 'Unpaid', cls: 'bg-rose-50 text-rose-700' },
  credit: { text: 'Credit balance', cls: 'bg-blue-50 text-blue-700' },
  no_charges: { text: 'No charges', cls: 'bg-stone-100 text-slate-600' },
};

export function MoneyView() {
  const { showToast } = useMilkid();
  const [month, setMonth] = useState(() => getBusinessMonth());
  const [search, setSearch] = useState('');
  const [area, setArea] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [page, setPage] = useState(1);

  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [items, setItems] = useState<BillingCustomerRow[]>([]);
  const [areas, setAreas] = useState<string[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [payingRow, setPayingRow] = useState<BillingCustomerRow | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<'cash' | 'UPI' | 'bank_transfer' | 'other'>('cash');
  const [payRef, setPayRef] = useState('');
  const [confirmOverpay, setConfirmOverpay] = useState(false);
  const [submittingPay, setSubmittingPay] = useState(false);

  const [historyRow, setHistoryRow] = useState<BillingCustomerRow | null>(null);
  const [historyItems, setHistoryItems] = useState<PaymentRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadBilling = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await billingService.list({
        month,
        search: search.trim(),
        area,
        paymentStatus,
        page,
        limit: 20,
      });
      setSummary(res.summary);
      setItems(res.items);
      setAreas(res.areas);
      setTotalPages(res.pagination.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load monthly billing');
    } finally {
      setLoading(false);
    }
  }, [month, search, area, paymentStatus, page]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (!payingRow || submittingPay) return;
    const rupees = Number(payAmount);
    if (!Number.isFinite(rupees) || rupees <= 0) return;

    setSubmittingPay(true);
    try {
      await paymentService.record({
        customerId: payingRow.customerId,
        billingMonth: month,
        amountPaise: rupeesToPaise(rupees),
        paymentDate: getBusinessDate(),
        paymentMethod: payMethod,
        referenceNumber: payRef.trim() || undefined,
        idempotencyKey: crypto.randomUUID(),
        confirmOverpayment: confirmOverpay,
      });
      showToast(`Recorded ${inr(rupees)} for ${payingRow.name}`);
      setPayingRow(null);
      setPayAmount('');
      setPayRef('');
      setConfirmOverpay(false);
      await loadBilling();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to record payment');
    } finally {
      setSubmittingPay(false);
    }
  }

  async function openHistory(row: BillingCustomerRow) {
    setHistoryRow(row);
    setLoadingHistory(true);
    try {
      const res = await paymentService.list({ customerId: row.customerId, month });
      setHistoryItems(res.items);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load payment history');
    } finally {
      setLoadingHistory(false);
    }
  }

  async function handleReverse(paymentId: string) {
    const reason = window.prompt('Enter reason for reversing this payment:');
    if (!reason || reason.trim().length < 3) return;
    try {
      await paymentService.reverse(paymentId, reason.trim());
      showToast('Payment reversed');
      if (historyRow) await openHistory(historyRow);
      await loadBilling();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to reverse payment');
    }
  }

  function handleDownloadPdf() {
    if (!summary) return;
    const pad = (v: string, w: number, right = false) =>
      right ? v.slice(0, w).padStart(w) : v.slice(0, w).padEnd(w);
    const line = '='.repeat(78);
    const dash = '-'.repeat(78);
    const lines = [
      `Billing Month : ${month}          Generated : ${getBusinessDate()}`,
      line,
      `Total Customers : ${summary.totalCustomers}          Total Milk : ${mlToLitres(summary.totalDeliveredMl)} L`,
      `Total Billed    : Rs.${paiseToRupees(summary.totalBilledPaise)}`,
      `Total Collected : Rs.${paiseToRupees(summary.totalPaidPaise)}`,
      `Total Due       : Rs.${paiseToRupees(summary.totalOutstandingPaise)}`,
      line,
      `${pad('Code', 10)} ${pad('Customer', 19)} ${pad('Litres', 7, true)} ${pad('Billed', 9, true)} ${pad('Paid', 9, true)} ${pad('Due', 9, true)} ${pad('Status', 8)}`,
      dash,
      ...items.map(
        r =>
          `${pad(r.customerCode, 10)} ${pad(r.name, 19)} ${pad(`${mlToLitres(r.totalDeliveredMl)}L`, 7, true)} ${pad(`Rs.${paiseToRupees(r.totalBilledPaise)}`, 9, true)} ${pad(`Rs.${paiseToRupees(r.totalPaidPaise)}`, 9, true)} ${pad(`Rs.${paiseToRupees(r.outstandingPaise)}`, 9, true)} ${pad(STATUS_LABELS[r.paymentStatus].text, 8)}`,
      ),
      dash,
      `${pad('TOTAL', 30)} ${pad(`${mlToLitres(summary.totalDeliveredMl)}L`, 7, true)} ${pad(`Rs.${paiseToRupees(summary.totalBilledPaise)}`, 9, true)} ${pad(`Rs.${paiseToRupees(summary.totalPaidPaise)}`, 9, true)} ${pad(`Rs.${paiseToRupees(summary.totalOutstandingPaise)}`, 9, true)}`,
      line,
    ];
    const blob = buildPdfBlob('MILKID DAIRY - MONTHLY BILLING STATEMENT', lines);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `milkid-billing-${month}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('PDF report downloaded');
  }

  return (
    <>
      <PageHeader title="Money & Billing" subtitle={`Monthly overview · ${month}`} />
      <div className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
        {summary && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard
              label="Total Billed"
              value={inr(paiseToRupees(summary.totalBilledPaise))}
              icon={<IndianRupee className="h-4 w-4" />}
            />
            <StatCard
              label="Collected"
              value={inr(paiseToRupees(summary.totalPaidPaise))}
              tone="emerald"
              icon={<Wallet className="h-4 w-4" />}
            />
            <StatCard
              label="Outstanding"
              value={inr(paiseToRupees(summary.totalOutstandingPaise))}
              tone={summary.totalOutstandingPaise > 0 ? 'danger' : 'emerald'}
            />
            <StatCard
              label="Credits"
              value={inr(paiseToRupees(summary.totalCreditPaise))}
              subtext={`${summary.paidCustomerCount} paid · ${summary.unpaidCustomerCount} unpaid`}
            />
          </div>
        )}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <input
            type="month"
            aria-label="Billing month"
            value={month}
            onChange={e => {
              setMonth(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
          />
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              type="search"
              placeholder="Search customer or code…"
              value={search}
              onChange={e => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          <select
            aria-label="Filter by area"
            value={area}
            onChange={e => {
              setArea(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="">All areas</option>
            {areas.map(a => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
          <select
            aria-label="Filter by payment status"
            value={paymentStatus}
            onChange={e => {
              setPaymentStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="all">All statuses</option>
            <option value="unpaid">Unpaid</option>
            <option value="partially_paid">Partially paid</option>
            <option value="paid">Paid</option>
            <option value="credit">Credit balance</option>
          </select>
          <Button variant="secondary" onClick={handleDownloadPdf} disabled={!summary || loading}>
            <Download className="h-4 w-4" />
            Download PDF
          </Button>
        </div>

        {error && <ErrorState message={error} />}

        {loading ? (
          <LoadingSkeleton />
        ) : !items.length ? (
          <EmptyState
            icon={<IndianRupee className="h-8 w-8" />}
            title="No billing records"
            description="No deliveries or payments match this month and filter."
          />
        ) : (
          <div className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white px-4 py-2 shadow-xs">
            {items.map(row => {
              const badge = STATUS_LABELS[row.paymentStatus];
              const cleanPhone = row.phone.replace(/\D/g, '');
              const hasPhone = cleanPhone.length === 10;
              const waText = encodeURIComponent(
                `Hello ${row.name},\n\nYour Milkid milk bill for ${month} is ${inr(paiseToRupees(row.totalBilledPaise))}.\n\nAmount paid: ${inr(paiseToRupees(row.totalPaidPaise))}\nOutstanding balance: ${inr(paiseToRupees(row.outstandingPaise))}\n\nKindly complete the pending payment. Thank you!`,
              );

              function handleDownloadPdf() {
    if (!summary) return;
    const pad = (v: string, w: number, right = false) =>
      right ? v.slice(0, w).padStart(w) : v.slice(0, w).padEnd(w);
    const line = '='.repeat(78);
    const dash = '-'.repeat(78);
    const lines = [
      `Billing Month : ${month}          Generated : ${getBusinessDate()}`,
      line,
      `Total Customers : ${summary.totalCustomers}          Total Milk : ${mlToLitres(summary.totalDeliveredMl)} L`,
      `Total Billed    : Rs.${paiseToRupees(summary.totalBilledPaise)}`,
      `Total Collected : Rs.${paiseToRupees(summary.totalPaidPaise)}`,
      `Total Due       : Rs.${paiseToRupees(summary.totalOutstandingPaise)}`,
      line,
      `${pad('Code', 10)} ${pad('Customer', 19)} ${pad('Litres', 7, true)} ${pad('Billed', 9, true)} ${pad('Paid', 9, true)} ${pad('Due', 9, true)} ${pad('Status', 8)}`,
      dash,
      ...items.map(
        r =>
          `${pad(r.customerCode, 10)} ${pad(r.name, 19)} ${pad(`${mlToLitres(r.totalDeliveredMl)}L`, 7, true)} ${pad(`Rs.${paiseToRupees(r.totalBilledPaise)}`, 9, true)} ${pad(`Rs.${paiseToRupees(r.totalPaidPaise)}`, 9, true)} ${pad(`Rs.${paiseToRupees(r.outstandingPaise)}`, 9, true)} ${pad(STATUS_LABELS[r.paymentStatus].text, 8)}`,
      ),
      dash,
      `${pad('TOTAL', 30)} ${pad(`${mlToLitres(summary.totalDeliveredMl)}L`, 7, true)} ${pad(`Rs.${paiseToRupees(summary.totalBilledPaise)}`, 9, true)} ${pad(`Rs.${paiseToRupees(summary.totalPaidPaise)}`, 9, true)} ${pad(`Rs.${paiseToRupees(summary.totalOutstandingPaise)}`, 9, true)}`,
      line,
    ];
    const blob = buildPdfBlob('MILKID DAIRY - MONTHLY BILLING STATEMENT', lines);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `milkid-billing-${month}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('PDF report downloaded');
  }

  return (
                <div
                  key={row.customerId}
                  className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">
                        {row.customerCode}
                      </span>
                      <span className="truncate text-sm font-bold text-slate-900">{row.name}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${badge.cls}`}>
                        {badge.text}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {mlToLitres(row.totalDeliveredMl)} L · Bill {inr(paiseToRupees(row.totalBilledPaise))} · Paid {inr(paiseToRupees(row.totalPaidPaise))}
                    </p>
                    <p className="text-xs font-bold text-slate-800">
                      {row.creditPaise > 0
                        ? `Credit: ${inr(paiseToRupees(row.creditPaise))}`
                        : `Outstanding: ${inr(paiseToRupees(row.outstandingPaise))}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      onClick={() => {
                        setPayingRow(row);
                        setPayAmount(
                          row.outstandingPaise > 0
                            ? String(paiseToRupees(row.outstandingPaise))
                            : '',
                        );
                        setConfirmOverpay(false);
                      }}
                    >
                      Record Payment
                    </Button>
                    <Button variant="secondary" onClick={() => openHistory(row)}>
                      <History className="h-3.5 w-3.5" />
                      History
                    </Button>
                    {hasPhone && row.outstandingPaise > 0 && (
                      <a
                        target="_blank"
                        rel="noopener noreferrer"
                        href={`https://wa.me/91${cleanPhone}?text=${waText}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Remind
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              Previous
            </Button>
            <span className="text-xs font-semibold text-slate-600">
              Page {page} of {totalPages}
            </span>
            <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
              Next
            </Button>
          </div>
        )}
      </div>

      {payingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleRecordPayment} className="w-full max-w-sm space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Record Payment · {payingRow.name}</h3>
            <p className="text-xs text-slate-500">
              Outstanding: {inr(paiseToRupees(payingRow.outstandingPaise))}
            </p>
            <Input
              type="number"
              step="any"
              min="1"
              required
              placeholder="Amount in ₹"
              value={payAmount}
              onChange={e => setPayAmount(e.target.value)}
            />
            <select
              value={payMethod}
              onChange={e => setPayMethod(e.target.value as typeof payMethod)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="other">Other</option>
            </select>
            <Input
              placeholder="Reference number (optional)"
              value={payRef}
              onChange={e => setPayRef(e.target.value)}
            />
            {Number(payAmount) > paiseToRupees(payingRow.outstandingPaise) && (
              <label className="flex items-center gap-2 text-xs text-amber-700">
                <input
                  type="checkbox"
                  checked={confirmOverpay}
                  onChange={e => setConfirmOverpay(e.target.checked)}
                />
                Confirm overpayment (will be recorded as credit)
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setPayingRow(null)}>Cancel</Button>
              <Button type="submit" disabled={submittingPay}>
                {submittingPay ? 'Saving…' : 'Save Payment'}
              </Button>
            </div>
          </form>
        </div>
      )}

      {historyRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Payment History · {historyRow.name}
              </h3>
              <Button variant="secondary" onClick={() => setHistoryRow(null)}>Close</Button>
            </div>
            {loadingHistory ? (
              <p className="text-xs text-slate-500">Loading…</p>
            ) : !historyItems.length ? (
              <p className="text-xs text-slate-500">No payments recorded for {month}.</p>
            ) : (
              <div className="max-h-72 divide-y divide-stone-200 overflow-y-auto">
                {historyItems.map(p => (
                  <div key={p._id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">
                        {inr(paiseToRupees(p.amountPaise))} · {p.paymentMethod}
                        {p.status === 'reversed' && (
                          <span className="ml-2 rounded bg-rose-100 px-1.5 py-0.5 text-rose-700">
                            Reversed
                          </span>
                        )}
                      </p>
                      <p className="text-slate-500">{p.paymentDate}</p>
                    </div>
                    {p.status === 'recorded' && (
                      <Button variant="danger" onClick={() => handleReverse(p._id)}>
                        Reverse
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
