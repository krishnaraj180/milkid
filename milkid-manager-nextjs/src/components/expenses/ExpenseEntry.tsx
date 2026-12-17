'use client';

import { Camera, Check, Receipt, Upload, X } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { useMilkid } from '@/hooks/useMilkid';
import { apiRequest } from '@/lib/api-client';
import { EXPENSE_CATEGORIES, type ExtractedReceipt } from '@/lib/ai/receipts/schemas';
import { getBusinessDate } from '@/lib/date';
import { paiseToRupees, rupeesToPaise } from '@/lib/money';

interface ExtractResponse {
  receiptHash: string;
  extracted: ExtractedReceipt;
  duplicateWarning: string | null;
}

export function ExpenseEntry({
  onSaved,
  scannerEnabled,
}: {
  onSaved: () => void;
  scannerEnabled: boolean;
}) {
  const { showToast } = useMilkid();
  const [open, setOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [receiptHash, setReceiptHash] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const [vendorName, setVendorName] = useState('');
  const [receiptDate, setReceiptDate] = useState(() => getBusinessDate());
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [amountRupees, setAmountRupees] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    if (!scannerEnabled) return;
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type.startsWith('image/')) {
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewUrl(null);
    }

    setExtracting(true);
    setReceiptHash('');
    setDuplicateWarning(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/ai/receipts/extract', { method: 'POST', body: form });
      const json = (await res.json()) as { ok: boolean; data?: ExtractResponse; error?: { message?: string } };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message || 'Could not extract receipt');
      }
      const { extracted, receiptHash: hash, duplicateWarning: dup } = json.data;
      setReceiptHash(hash);
      setDuplicateWarning(dup);
      setVendorName(extracted.vendorName ?? '');
      setReceiptDate(extracted.receiptDate ?? getBusinessDate());
      setCategory(extracted.category ?? EXPENSE_CATEGORIES[0]);
      setAmountRupees(extracted.totalPaise !== null ? String(paiseToRupees(extracted.totalPaise)) : '');
      setNotes(extracted.notes ?? '');
      showToast('Receipt extracted — review and confirm');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Receipt extraction failed');
    } finally {
      setExtracting(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const rupees = Number(amountRupees);
    if (!vendorName.trim() || !Number.isFinite(rupees) || rupees < 0 || saving) return;

    setSaving(true);
    try {
      await apiRequest('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({
          vendorName: vendorName.trim(),
          receiptDate,
          category,
          amountPaise: rupeesToPaise(rupees),
          entrySource: receiptHash ? 'receipt_scan' : 'manual',
          receiptHash: receiptHash || undefined,
          notes: notes.trim() || undefined,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      showToast('Expense saved');
      setOpen(false);
      setPreviewUrl(null);
      setReceiptHash('');
      setVendorName('');
      setReceiptDate(getBusinessDate());
      setCategory(EXPENSE_CATEGORIES[0]);
      setAmountRupees('');
      setNotes('');
      onSaved();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save expense');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Receipt className="h-4 w-4" />
        Add Expense
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true">
          <div className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Add Expense</h3>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg p-1 text-slate-400 hover:bg-stone-100">
                <X className="h-4 w-4" />
              </button>
            </div>

            {scannerEnabled && (
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-100">
                  <Camera className="h-4 w-4 text-emerald-700" />
                  Take Photo
                  <input type="file" accept="image/*" capture="environment" onChange={handleFile} hidden />
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-stone-100">
                  <Upload className="h-4 w-4 text-emerald-700" />
                  Upload Image / PDF
                  <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={handleFile} hidden />
                </label>
              </div>
            )}

            {extracting && <p className="text-xs font-semibold text-emerald-700">Extracting receipt details…</p>}
            {duplicateWarning && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                {duplicateWarning}
              </p>
            )}
            {previewUrl && (
              <img src={previewUrl} alt="Receipt preview" className="max-h-48 w-full rounded-xl border border-stone-200 object-contain" />
            )}

            <form onSubmit={handleSave} className="space-y-3">
              <FormField id="exp-vendor" label="Vendor / Supplier *">
                <Input id="exp-vendor" required value={vendorName} onChange={e => setVendorName(e.target.value)} />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField id="exp-date" label="Receipt Date *">
                  <Input id="exp-date" type="date" required value={receiptDate} onChange={e => setReceiptDate(e.target.value)} />
                </FormField>
                <FormField id="exp-amount" label="Total Amount (₹) *">
                  <Input id="exp-amount" type="number" step="any" min="0" required value={amountRupees} onChange={e => setAmountRupees(e.target.value)} />
                </FormField>
              </div>
              <FormField id="exp-cat" label="Category *">
                <select
                  id="exp-cat"
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {EXPENSE_CATEGORIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </FormField>
              <FormField id="exp-notes" label="Notes">
                <Input id="exp-notes" value={notes} onChange={e => setNotes(e.target.value)} />
              </FormField>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={saving || extracting}>
                  <Check className="h-4 w-4" />
                  {saving ? 'Saving…' : 'Confirm & Save'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
