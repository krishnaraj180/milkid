'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Edit2, MapPin, Milk, Phone, Plus, RotateCcw, Search, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { LoadingSkeleton } from '@/components/ui/LoadingSkeleton';
import { useMilkid } from '@/hooks/useMilkid';
import { inr } from '@/lib/milkid';
import { litresToMl, mlToLitres, paiseToRupees, rupeesToPaise } from '@/lib/money';
import { customerService, type CustomerRecord } from '@/services/customer.service';

const customerFormSchema = z.object({
  name: z.string().trim().min(1, 'Customer name is required').max(120),
  phone: z
    .string()
    .trim()
    .refine(val => val === '' || /^[6-9][0-9]{9}$/.test(val), {
      message: 'Enter a valid 10-digit Indian mobile number',
    }),
  area: z.string().trim().max(120),
  qtyLitres: z.number({ message: 'Enter a valid quantity' }).positive('Daily quantity must be greater than 0'),
  priceRupees: z.number({ message: 'Enter a valid price' }).min(0, 'Price cannot be negative'),
});

type CustomerFormValues = z.infer<typeof customerFormSchema>;

export function CustomersView() {
  const { showToast } = useMilkid();
  const [items, setItems] = useState<CustomerRecord[]>([]);
  const [areas, setAreas] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'all'>('active');

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CustomerRecord | null>(null);
  const [pendingDeactivate, setPendingDeactivate] = useState<CustomerRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CustomerRecord | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: { name: '', phone: '', area: '', qtyLitres: 0, priceRupees: 0 },
  });

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await customerService.list({
        search: search.trim(),
        area: areaFilter,
        status: statusFilter,
        page,
        limit: 20,
      });
      setItems(res.items);
      setAreas(res.areas);
      setTotalPages(res.pagination.totalPages);
      setTotal(res.pagination.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  }, [search, areaFilter, statusFilter, page]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  function openAddForm() {
    setEditing(null);
    reset({ name: '', phone: '', area: '', qtyLitres: 0, priceRupees: 0 });
    setShowForm(true);
  }

  function openEditForm(c: CustomerRecord) {
    setEditing(c);
    reset({
      name: c.name,
      phone: c.phone ?? '',
      area: c.area ?? '',
      qtyLitres: mlToLitres(c.dailyQuantityMl),
      priceRupees: paiseToRupees(c.pricePerLitrePaise),
    });
    setShowForm(true);
  }

  async function onSubmit(values: CustomerFormValues) {
    try {
      if (editing) {
        await customerService.update(editing._id, {
          name: values.name,
          phone: values.phone,
          area: values.area,
          dailyQuantityMl: litresToMl(values.qtyLitres),
          pricePerLitrePaise: rupeesToPaise(values.priceRupees),
        });
        showToast(`${values.name} updated`);
      } else {
        const res = await customerService.create({
          name: values.name,
          phone: values.phone,
          area: values.area,
          dailyQuantityMl: litresToMl(values.qtyLitres),
          pricePerLitrePaise: rupeesToPaise(values.priceRupees),
        });
        showToast(
          res.warnings.length > 0
            ? `${res.customer.name} added (Warning: duplicate phone)`
            : `${res.customer.name} added`,
        );
      }
      setShowForm(false);
      setEditing(null);
      await loadCustomers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save customer');
    }
  }

  async function handleDeactivate(c: CustomerRecord) {
    try {
      await customerService.deactivate(c._id);
      showToast(`${c.name} deactivated`);
      setPendingDeactivate(null);
      await loadCustomers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to deactivate customer');
    }
  }

  async function handleReactivate(c: CustomerRecord) {
    try {
      await customerService.update(c._id, { isActive: true });
      showToast(`${c.name} reactivated`);
      await loadCustomers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to reactivate customer');
    }
  }

  async function handleDelete(c: CustomerRecord) {
    try {
      await customerService.permanentlyDelete(c._id);
      showToast(`${c.name} permanently deleted`);
      setPendingDelete(null);
      await loadCustomers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete customer');
    }
  }

  return (
    <>
      <PageHeader title="Customers" subtitle={`${total} matching customers`} />
      <div className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                type="search"
                placeholder="Search name, code, area, or phone…"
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
              value={areaFilter}
              onChange={e => {
                setAreaFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="">All areas</option>
              {areas.map(area => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={e => {
                setStatusFilter(e.target.value as 'active' | 'inactive' | 'all');
                setPage(1);
              }}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="all">All</option>
            </select>
          </div>
          <Button onClick={showForm ? () => setShowForm(false) : openAddForm}>
            <Plus className="h-4 w-4" />
            {showForm ? 'Close Form' : 'Add Customer'}
          </Button>
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
          >
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              {editing ? `Edit ${editing.name} (${editing.customerCode})` : 'Register New Customer'}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField id="cust-name" label="Name *" error={errors.name?.message}>
                <Input id="cust-name" placeholder="Enter customer name" {...register('name')} />
              </FormField>
              <FormField id="cust-phone" label="Phone (10 digits)" error={errors.phone?.message}>
                <Input
                  id="cust-phone"
                  type="tel"
                  inputMode="numeric"
                  placeholder="10-digit mobile number"
                  {...register('phone')}
                />
              </FormField>
              <FormField id="cust-area" label="Area / Street" error={errors.area?.message}>
                <Input id="cust-area" placeholder="Enter area or street" {...register('area')} />
              </FormField>
              <FormField id="cust-qty" label="Daily Quantity (Litres) *" error={errors.qtyLitres?.message}>
                <Input
                  id="cust-qty"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  {...register('qtyLitres', { valueAsNumber: true })}
                />
              </FormField>
              <FormField id="cust-price" label="Price per Litre (₹) *" error={errors.priceRupees?.message}>
                <Input
                  id="cust-price"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  {...register('priceRupees', { valueAsNumber: true })}
                />
              </FormField>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving…' : editing ? 'Update Customer' : 'Save Customer'}
              </Button>
            </div>
          </form>
        )}

        {error && <ErrorState message={error} />}

        {loading ? (
          <LoadingSkeleton />
        ) : !items.length ? (
          <EmptyState
            icon={<Users className="h-8 w-8" />}
            title="No customers found"
            description="Add a customer or adjust your search and filter criteria."
          />
        ) : (
          <div className="space-y-2.5">
            {items.map(c => (
              <div
                key={c._id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center ${
                  c.isActive ? 'border-stone-200 bg-white' : 'border-stone-200 bg-stone-50 opacity-75'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">
                      {c.customerCode}
                    </span>
                    <h3 className="truncate text-sm font-bold text-slate-900">{c.name}</h3>
                    {!c.isActive && (
                      <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        Inactive
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Milk className="h-3.5 w-3.5 text-emerald-700" />
                      {mlToLitres(c.dailyQuantityMl)} L/day · {inr(paiseToRupees(c.pricePerLitrePaise))}/L
                    </span>
                    {c.area && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {c.area}
                      </span>
                    )}
                    {c.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" />
                        {c.phone}
                      </span>
                    )}
                    <span>Bottles: {c.bottleBalance}</span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                  <Button variant="secondary" onClick={() => openEditForm(c)}>
                    <Edit2 className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  {c.isActive ? (
                    <>
                      <Button variant="danger" onClick={() => setPendingDeactivate(c)}>
                        Deactivate
                      </Button>
                      <Button variant="danger" onClick={() => setPendingDelete(c)}>
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button variant="secondary" onClick={() => handleReactivate(c)}>
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reactivate
                      </Button>
                      <Button variant="danger" onClick={() => setPendingDelete(c)}>
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}

            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span className="text-xs font-semibold text-slate-600">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="secondary"
                  disabled={page >= totalPages}
                  onClick={() => setPage(p => p + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!pendingDeactivate}
        title="Deactivate Customer"
        description={
          pendingDeactivate
            ? `Deactivate ${pendingDeactivate.name}? Their historical deliveries, bottles, and billing records will be preserved.`
            : ''
        }
        confirmLabel="Deactivate"
        onCancel={() => setPendingDeactivate(null)}
        onConfirm={() => {
          if (pendingDeactivate) handleDeactivate(pendingDeactivate);
        }}
      />
      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete Customer Permanently"
        description={
          pendingDelete
            ? `Delete ${pendingDelete.name} permanently? This removes the customer and all delivery, payment, and bottle history. This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Permanently"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) handleDelete(pendingDelete);
        }}
      />
    </>
  );
}
