'use client';

import { Download, Save, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ExpenseEntry } from '@/components/expenses/ExpenseEntry';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { StatCard } from '@/components/ui/StatCard';
import { useMilkid } from '@/hooks/useMilkid';
import { apiRequest } from '@/lib/api-client';
import { calculateCostAndGrowth, type CostSettingsInput } from '@/lib/calculations/costs';
import { inr } from '@/lib/milkid';
import { litresToMl, mlToLitres, paiseToRupees, rupeesToPaise } from '@/lib/money';
import { buildPdfBlob } from '@/lib/pdf';
import { costService } from '@/services/cost.service';

interface RecordedExpense {
  _id: string;
  vendorName: string;
  receiptDate: string;
  category: string;
  amountPaise: number;
  entrySource: 'manual' | 'voice' | 'receipt_scan';
  notes?: string;
}

export function CostsView() {
  const { showToast } = useMilkid();
  const [form, setForm] = useState<CostSettingsInput | null>(null);
  const [expenses, setExpenses] = useState<RecordedExpense[]>([]);
  const [dirty, setDirty] = useState(false);
  const [receiptScannerEnabled, setReceiptScannerEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadCosts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [res, expRes, aiStatus] = await Promise.all([
        costService.get(),
        apiRequest<{ items: RecordedExpense[] }>('/api/expenses'),
        apiRequest<{ flags?: { receiptScannerEnabled: boolean } }>('/api/ai/status').catch(() => ({
          flags: { receiptScannerEnabled: false },
        })),
      ]);
      setExpenses(expRes.items);
      setReceiptScannerEnabled(Boolean(aiStatus.flags?.receiptScannerEnabled));
      setForm({
        feedPaise: res.settings.feedPaise,
        labourPaise: res.settings.labourPaise,
        veterinaryPaise: res.settings.veterinaryPaise,
        packagingPaise: res.settings.packagingPaise,
        transportPaise: res.settings.transportPaise,
        otherPaise: res.settings.otherPaise,
        litresSoldPerDayMl: res.settings.litresSoldPerDayMl,
        sellingPricePerLitrePaise: res.settings.sellingPricePerLitrePaise,
        yieldPerCowPerDayMl: res.settings.yieldPerCowPerDayMl,
        targetLitresPerDayMl: res.settings.targetLitresPerDayMl,
      });
      setDirty(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cost settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCosts();
  }, [loadCosts]);

  async function handleSave() {
    if (!form || saving) return;
    setSaving(true);
    try {
      const res = await costService.update(form);
      setForm({
        feedPaise: res.settings.feedPaise,
        labourPaise: res.settings.labourPaise,
        veterinaryPaise: res.settings.veterinaryPaise,
        packagingPaise: res.settings.packagingPaise,
        transportPaise: res.settings.transportPaise,
        otherPaise: res.settings.otherPaise,
        litresSoldPerDayMl: res.settings.litresSoldPerDayMl,
        sellingPricePerLitrePaise: res.settings.sellingPricePerLitrePaise,
        yieldPerCowPerDayMl: res.settings.yieldPerCowPerDayMl,
        targetLitresPerDayMl: res.settings.targetLitresPerDayMl,
      });
      setDirty(false);
      showToast('Cost settings saved');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save cost settings');
    } finally {
      setSaving(false);
    }
  }

  function updateRupees(key: keyof CostSettingsInput, raw: string) {
    if (!form) return;
    const val = raw === '' ? 0 : Number(raw);
    if (!Number.isFinite(val) || val < 0) return;
    setForm({ ...form, [key]: rupeesToPaise(val) });
    setDirty(true);
  }

  function updateLitres(key: keyof CostSettingsInput, raw: string) {
    if (!form) return;
    const val = raw === '' ? 0 : Number(raw);
    if (!Number.isFinite(val) || val < 0) return;
    setForm({ ...form, [key]: litresToMl(val) });
    setDirty(true);
  }

  if (loading || !form) {
    return (
      <>
        <PageHeader title="Costs & Growth" subtitle="Loading planning settings…" />
        <div className="mx-auto max-w-5xl p-4 md:p-6">
          {error ? <ErrorState message={error} /> : <LoadingSkeleton />}
        </div>
      </>
    );
  }

  const calc = calculateCostAndGrowth(form);

  return (
    <>
      <PageHeader
        title="Costs & Growth"
        subtitle="Monthly operating estimates & herd scaling projections"
      />
      <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500">
            {dirty ? '● Unsaved changes' : 'All changes saved'}
          </span>
          <div className="flex items-center gap-2">
            <ExpenseEntry onSaved={loadCosts} scannerEnabled={receiptScannerEnabled} />
            <Button onClick={handleSave} disabled={saving || !dirty}>
              <Save className="h-4 w-4" />
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <StatCard label="Est. Monthly Cost" value={inr(paiseToRupees(calc.monthlyCostPaise))} />
          <StatCard label="Est. Revenue" value={inr(paiseToRupees(calc.estimatedMonthlyRevenuePaise))} />
          <StatCard
            label="Cost / Litre"
            value={calc.costPerLitrePaise !== null ? inr(paiseToRupees(calc.costPerLitrePaise)) : 'Unavailable'}
          />
          <StatCard
            label="Est. Profit"
            value={inr(paiseToRupees(calc.estimatedMonthlyProfitPaise))}
            tone={calc.estimatedMonthlyProfitPaise >= 0 ? 'emerald' : 'danger'}
          />
          <StatCard
            label="Break-even"
            value={calc.breakEvenLitresPerDay !== null ? `${calc.breakEvenLitresPerDay.toFixed(1)} L/day` : 'Unavailable'}
          />
        </div>

        <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
          <h2 className="mb-3 text-sm font-bold text-slate-900">
            Monthly Operating Expenses &amp; Sales Assumptions
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField id="c-feed" label="Feed / month (₹)">
              <Input id="c-feed" type="number" min="0" step="any" value={form.feedPaise === 0 ? '' : paiseToRupees(form.feedPaise)} onChange={e => updateRupees('feedPaise', e.target.value)} />
            </FormField>
            <FormField id="c-labour" label="Labour / month (₹)">
              <Input id="c-labour" type="number" min="0" step="any" value={form.labourPaise === 0 ? '' : paiseToRupees(form.labourPaise)} onChange={e => updateRupees('labourPaise', e.target.value)} />
            </FormField>
            <FormField id="c-vet" label="Veterinary & medicine (₹)">
              <Input id="c-vet" type="number" min="0" step="any" value={form.veterinaryPaise === 0 ? '' : paiseToRupees(form.veterinaryPaise)} onChange={e => updateRupees('veterinaryPaise', e.target.value)} />
            </FormField>
            <FormField id="c-pack" label="Bottles & cleaning (₹)">
              <Input id="c-pack" type="number" min="0" step="any" value={form.packagingPaise === 0 ? '' : paiseToRupees(form.packagingPaise)} onChange={e => updateRupees('packagingPaise', e.target.value)} />
            </FormField>
            <FormField id="c-fuel" label="Transport & fuel (₹)">
              <Input id="c-fuel" type="number" min="0" step="any" value={form.transportPaise === 0 ? '' : paiseToRupees(form.transportPaise)} onChange={e => updateRupees('transportPaise', e.target.value)} />
            </FormField>
            <FormField id="c-other" label="Other expenses (₹)">
              <Input id="c-other" type="number" min="0" step="any" value={form.otherPaise === 0 ? '' : paiseToRupees(form.otherPaise)} onChange={e => updateRupees('otherPaise', e.target.value)} />
            </FormField>
            <FormField id="c-liters" label="Litres sold per day">
              <Input id="c-liters" type="number" min="0" step="any" value={form.litresSoldPerDayMl === 0 ? '' : mlToLitres(form.litresSoldPerDayMl)} onChange={e => updateLitres('litresSoldPerDayMl', e.target.value)} />
            </FormField>
            <FormField id="c-price" label="Selling price (₹/L)">
              <Input id="c-price" type="number" min="0" step="any" value={form.sellingPricePerLitrePaise === 0 ? '' : paiseToRupees(form.sellingPricePerLitrePaise)} onChange={e => updateRupees('sellingPricePerLitrePaise', e.target.value)} />
            </FormField>
          </div>
        </section>

        <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Business Growth Projections (Estimates)
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FormField id="g-yield" label="Litres per cow per day">
              <Input id="g-yield" type="number" min="0" step="any" value={form.yieldPerCowPerDayMl === 0 ? '' : mlToLitres(form.yieldPerCowPerDayMl)} onChange={e => updateLitres('yieldPerCowPerDayMl', e.target.value)} />
            </FormField>
            <FormField id="g-target" label="Target litres per day">
              <Input id="g-target" type="number" min="0" step="any" value={form.targetLitresPerDayMl === 0 ? '' : mlToLitres(form.targetLitresPerDayMl)} onChange={e => updateLitres('targetLitresPerDayMl', e.target.value)} />
            </FormField>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard label="Cows Required (Est.)" value={calc.requiredCows ?? 'Unavailable'} />
            <StatCard
              label="Projected Profit (Est.)"
              value={calc.projectedMonthlyProfitPaise !== null ? inr(paiseToRupees(calc.projectedMonthlyProfitPaise)) : 'Unavailable'}
              tone={calc.projectedMonthlyProfitPaise !== null && calc.projectedMonthlyProfitPaise >= 0 ? 'emerald' : 'danger'}
            />
            <StatCard
              label="Additional Profit (Est.)"
              value={calc.additionalProjectedProfitPaise !== null ? inr(paiseToRupees(calc.additionalProjectedProfitPaise)) : 'Unavailable'}
              subtext="Assumes constant cost per litre"
            />
          </div>
        </section>

        <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
          <h2 className="mb-3 text-sm font-bold text-slate-900">
            Recorded Expenses ({expenses.length})
          </h2>
          {!expenses.length ? (
            <p className="text-xs text-slate-500">
              No recorded expenses yet. Tap &ldquo;Add Expense&rdquo; above to record one.
            </p>
          ) : (
            <div className="divide-y divide-stone-200">
              {expenses.map(exp => (
                <div key={exp._id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">
                      {exp.vendorName}
                      <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {exp.category}
                      </span>
                    </p>
                    <p className="text-slate-500">
                      {exp.receiptDate} · {exp.entrySource.replace('_', ' ')}
                      {exp.notes ? ` · ${exp.notes}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-slate-900">
                      {inr(paiseToRupees(exp.amountPaise))}
                    </span>
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        try {
                          const blob = await buildPdfBlob('MILKID DAIRY - EXPENSE RECEIPT', [
                            `Vendor   : ${exp.vendorName}`,
                            `Date     : ${exp.receiptDate}`,
                            `Category : ${exp.category}`,
                            `Amount   : ₹${paiseToRupees(exp.amountPaise)}`,
                            `Source   : ${exp.entrySource.replace('_', ' ')}`,
                            ...(exp.notes ? [`Notes    : ${exp.notes}`] : []),
                          ]);
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `milkid-expense-${exp.receiptDate}.pdf`;
                          a.click();
                          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                          showToast('Expense receipt downloaded');
                        } catch (err) {
                          showToast(err instanceof Error ? err.message : 'Failed to generate PDF');
                        }
                      }}
                    >
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
