import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import { deleteSupplier, saveSupplier } from '../services/firestoreService';
import type { Supplier } from '../types';
import {
  dangerBtnClass,
  EmptyState,
  Field,
  inputClass,
  Modal,
  primaryBtnClass,
  secondaryBtnClass,
  textareaClass,
} from '../components/ui';

export function SuppliersView() {
  const { workspace, suppliers, products, purchaseOrders, canManageProcurement, canManageAdmin, showToast } =
    useStockSense();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    code: '',
    contactName: '',
    email: '',
    phone: '',
    address: '',
    leadTimeDays: '7',
    paymentTerms: 'Net 30',
    onTimeRate: '92',
    notes: '',
    active: true,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        (s.contactName || '').toLowerCase().includes(q)
    );
  }, [suppliers, search]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      code: '',
      contactName: '',
      email: '',
      phone: '',
      address: '',
      leadTimeDays: '7',
      paymentTerms: 'Net 30',
      onTimeRate: '92',
      notes: '',
      active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditing(s);
    setForm({
      name: s.name,
      code: s.code,
      contactName: s.contactName || '',
      email: s.email || '',
      phone: s.phone || '',
      address: s.address || '',
      leadTimeDays: String(s.leadTimeDays),
      paymentTerms: s.paymentTerms || '',
      onTimeRate: String(s.onTimeRate ?? 92),
      notes: s.notes || '',
      active: s.active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace) return;
    if (!form.name.trim() || !form.code.trim()) {
      showToast('Supplier name and code are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveSupplier(workspace.id, {
        id: editing?.id,
        name: form.name,
        code: form.code,
        contactName: form.contactName,
        email: form.email,
        phone: form.phone,
        address: form.address,
        leadTimeDays: Number(form.leadTimeDays) || 7,
        paymentTerms: form.paymentTerms,
        onTimeRate: Number(form.onTimeRate) || 92,
        notes: form.notes,
        active: form.active,
      });
      showToast(editing ? 'Supplier updated.' : 'Supplier added.');
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save supplier.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!workspace || !editing) return;
    try {
      await deleteSupplier(workspace.id, editing.id);
      showToast('Supplier removed.');
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete supplier.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search supplier name, code..."
            className={`${inputClass} pl-9`}
          />
        </div>
        {canManageProcurement && (
          <button onClick={openCreate} className={primaryBtnClass}>
            <Plus className="w-4 h-4" />
            Add Supplier
          </button>
        )}
      </div>

      {suppliers.length === 0 ? (
        <EmptyState
          title="No suppliers added yet"
          description="Centralize supplier contact details, standard lead times, payment terms, and purchasing notes to link them directly to SKUs and purchase orders."
          action={
            canManageProcurement && (
              <button onClick={openCreate} className={primaryBtnClass}>
                <Plus className="w-4 h-4" />
                Add First Supplier
              </button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((s) => {
            const skuCount = products.filter((p) => p.defaultSupplierId === s.id).length;
            const poCount = purchaseOrders.filter((po) => po.supplierId === s.id).length;
            return (
              <div key={s.id} className="bg-white border border-[#E2E6EC] rounded-xl p-5 flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-[#111827] truncate">{s.name}</h3>
                    <div className="text-xs text-[#64748B] mt-0.5">
                      <span className="font-mono">{s.code}</span>
                      {s.address ? ` · ${s.address}` : ''}
                    </div>
                  </div>
                  {canManageProcurement && (
                    <button
                      onClick={() => openEdit(s)}
                      className="p-1.5 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-[#F1F3F6] shrink-0 cursor-pointer"
                      aria-label={`Edit ${s.name}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-3 my-4 py-3 border-y border-[#E2E6EC] text-xs tabular-nums">
                  <div>
                    <div className="text-[#64748B]">Lead Time</div>
                    <div className="font-mono font-semibold text-[#111827] mt-0.5">{s.leadTimeDays} days</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">On-Time Rate</div>
                    <div className="font-mono font-semibold text-[#111827] mt-0.5">{s.onTimeRate ?? 92}%</div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">SKUs / POs</div>
                    <div className="font-mono font-semibold text-[#111827] mt-0.5">
                      {skuCount} / {poCount}
                    </div>
                  </div>
                </div>

                <div className="space-y-1 text-xs text-[#4B5563]">
                  {s.contactName && <div>Contact: {s.contactName}</div>}
                  {s.email && <div className="text-[#0F4C5C] truncate">{s.email}</div>}
                  {s.phone && <div className="font-mono text-[#64748B]">{s.phone}</div>}
                  {s.paymentTerms && <div className="text-[#64748B]">Terms: {s.paymentTerms}</div>}
                </div>

                {s.notes && (
                  <p className="mt-3 pt-3 border-t border-[#E2E6EC] text-xs text-[#64748B] leading-relaxed">
                    {s.notes}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Supplier' : 'Add Supplier'}
        subtitle="Store contact info, standard lead time, and purchasing notes."
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Supplier Name" required>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputClass}
                placeholder="Meridian Homeware Supply"
              />
            </Field>
            <Field label="Supplier Code" required>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                className={`${inputClass} font-mono`}
                placeholder="MR-HMW"
              />
            </Field>
            <Field label="Contact Person">
              <input
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Phone">
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Location / Address">
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Lead Time (Days)" required>
              <input
                type="number"
                min={0}
                max={365}
                value={form.leadTimeDays}
                onChange={(e) => setForm({ ...form, leadTimeDays: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="On-Time Delivery Rate (%)">
              <input
                type="number"
                min={0}
                max={100}
                value={form.onTimeRate}
                onChange={(e) => setForm({ ...form, onTimeRate: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>
          <Field label="Payment Terms">
            <input
              value={form.paymentTerms}
              onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
              className={inputClass}
              placeholder="Net 30"
            />
          </Field>
          <Field label="Purchasing Notes">
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={textareaClass}
              placeholder="Minimum order quantities, freight guidance, seasonal notes"
            />
          </Field>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E2E6EC]">
            <div>
              {editing && canManageAdmin && (
                <button type="button" onClick={handleDelete} className={dangerBtnClass}>
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClass}>
                Cancel
              </button>
              <button type="submit" disabled={saving} className={primaryBtnClass}>
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Supplier'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
