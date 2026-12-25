import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import { deleteProduct, saveProduct } from '../services/firestoreService';
import type { Product } from '../types';
import { downloadCsv, formatCurrency, formatNumber } from '../utils/format';
import {
  dangerBtnClass,
  EmptyState,
  Field,
  inputClass,
  Modal,
  primaryBtnClass,
  secondaryBtnClass,
  selectClass,
  StatusText,
  textareaClass,
} from '../components/ui';

export function ProductsView({ onRecordMovementFor }: { onRecordMovementFor: (product: Product) => void }) {
  const { workspace, products, suppliers, insights, canManageCatalogue, canManageAdmin, showToast } = useStockSense();
  const currency = workspace?.currency || 'USD';

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    sku: '',
    name: '',
    category: 'Drinkware',
    variant: '',
    description: '',
    unit: 'pcs',
    unitCost: '0',
    sellingPrice: '0',
    defaultSupplierId: '',
    reorderThreshold: '25',
    reorderQty: '50',
    safetyStock: '10',
    targetCoverDays: '21',
    active: true,
  });

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => set.add(p.category));
    return ['all', ...Array.from(set).sort()];
  }, [products]);

  const insightMap = useMemo(() => {
    const m = new Map<string, (typeof insights)[number]>();
    insights.forEach((i) => m.set(i.product.id, i));
    return m;
  }, [insights]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.variant || '').toLowerCase().includes(q) ||
        (p.defaultSupplierName || '').toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      sku: '',
      name: '',
      category: 'General',
      variant: '',
      description: '',
      unit: 'pcs',
      unitCost: '0',
      sellingPrice: '0',
      defaultSupplierId: suppliers[0]?.id || '',
      reorderThreshold: '25',
      reorderQty: '50',
      safetyStock: '10',
      targetCoverDays: String(workspace?.defaultTargetCoverDays || 21),
      active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      sku: p.sku,
      name: p.name,
      category: p.category,
      variant: p.variant || '',
      description: p.description || '',
      unit: p.unit,
      unitCost: String(p.unitCost),
      sellingPrice: String(p.sellingPrice),
      defaultSupplierId: p.defaultSupplierId || '',
      reorderThreshold: String(p.reorderThreshold),
      reorderQty: String(p.reorderQty),
      safetyStock: String(p.safetyStock),
      targetCoverDays: String(p.targetCoverDays || 21),
      active: p.active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace) return;
    if (!form.name.trim() || !form.sku.trim()) {
      showToast('Product name and SKU are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const sup = suppliers.find((s) => s.id === form.defaultSupplierId);
      await saveProduct(workspace.id, {
        id: editing?.id,
        sku: form.sku,
        name: form.name,
        category: form.category,
        variant: form.variant,
        description: form.description,
        unit: form.unit,
        unitCost: Number(form.unitCost) || 0,
        sellingPrice: Number(form.sellingPrice) || 0,
        defaultSupplierId: sup?.id || '',
        defaultSupplierName: sup?.name || '',
        reorderThreshold: Number(form.reorderThreshold) || 0,
        reorderQty: Number(form.reorderQty) || 0,
        safetyStock: Number(form.safetyStock) || 0,
        targetCoverDays: Number(form.targetCoverDays) || 21,
        active: form.active,
      });
      showToast(editing ? 'Product updated.' : 'Product added to catalogue.');
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!workspace || !editing) return;
    try {
      await deleteProduct(workspace.id, editing.id);
      showToast('Product removed.');
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete product.', 'error');
    }
  };

  const handleExport = () => {
    downloadCsv(
      'stocksense-catalogue.csv',
      ['SKU', 'Name', 'Variant', 'Category', 'On Hand', 'Available', 'Unit', 'Unit Cost', 'Selling Price', 'Threshold', 'Supplier', 'Status'],
      filtered.map((p) => {
        const ins = insightMap.get(p.id);
        return [
          p.sku,
          p.name,
          p.variant || '',
          p.category,
          ins?.totalQty ?? 0,
          ins?.availableQty ?? 0,
          p.unit,
          p.unitCost,
          p.sellingPrice,
          p.reorderThreshold,
          p.defaultSupplierName || '',
          ins?.status || 'healthy',
        ];
      })
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, product, supplier..."
              className={`${inputClass} pl-9`}
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 px-3 text-sm bg-white border border-[#CDD4DE] rounded-lg text-[#111827]"
            aria-label="Filter by category"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button onClick={handleExport} className={secondaryBtnClass} disabled={filtered.length === 0}>
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          {canManageCatalogue && (
            <button onClick={openCreate} className={primaryBtnClass}>
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          )}
        </div>
      </div>

      {products.length === 0 ? (
        <EmptyState
          title="No products in your catalogue yet"
          description="Add your first SKU with unit costs, preferred supplier, and reorder thresholds to start tracking multi-location availability."
          action={
            canManageCatalogue && (
              <button onClick={openCreate} className={primaryBtnClass}>
                <Plus className="w-4 h-4" />
                Add First Product
              </button>
            )
          }
        />
      ) : (
        <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F8FA] text-[#64748B] border-b border-[#E2E6EC]">
                <tr>
                  <th className="py-3 px-4 font-medium">Product / SKU</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Supplier</th>
                  <th className="py-3 px-4 font-medium text-right">Available</th>
                  <th className="py-3 px-4 font-medium text-right">Threshold</th>
                  <th className="py-3 px-4 font-medium text-right">Unit Cost</th>
                  <th className="py-3 px-4 font-medium text-right">Value</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {filtered.map((p) => {
                  const ins = insightMap.get(p.id);
                  return (
                    <tr key={p.id} className="hover:bg-[#F7F8FA]/80">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#111827]">{p.name}</div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          <span className="font-mono">{p.sku}</span>
                          {p.variant ? ` · ${p.variant}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#4B5563] whitespace-nowrap">{p.category}</td>
                      <td className="py-3 px-4 text-[#4B5563] whitespace-nowrap max-w-[180px] truncate">
                        {p.defaultSupplierName || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#111827] tabular-nums whitespace-nowrap">
                        {formatNumber(ins?.availableQty ?? 0)} {p.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                        {formatNumber(p.reorderThreshold)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#4B5563] tabular-nums whitespace-nowrap">
                        {formatCurrency(p.unitCost, currency)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#111827] tabular-nums whitespace-nowrap">
                        {formatCurrency(ins?.stockValue ?? 0, currency)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={ins?.status || 'healthy'} />
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => onRecordMovementFor(p)}
                            className="text-[11px] font-medium text-[#0F4C5C] hover:underline cursor-pointer"
                          >
                            Move
                          </button>
                          {canManageCatalogue && (
                            <button
                              onClick={() => openEdit(p)}
                              className="p-1 text-[#64748B] hover:text-[#111827] cursor-pointer"
                              aria-label={`Edit ${p.name}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-[#64748B]">
                      No products match your search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Product' : 'Add Product'}
        subtitle="Configure catalogue details, supplier mapping, and replenishment thresholds."
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Product Name" required>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputClass}
                placeholder="e.g. Insulated Travel Mug"
              />
            </Field>
            <Field label="Internal SKU" required hint="Letters, numbers, dashes, or underscores">
              <input
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className={`${inputClass} font-mono`}
                placeholder="HL-MUG-BLK"
              />
            </Field>
            <Field label="Category" required>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className={inputClass}
                placeholder="Drinkware"
              />
            </Field>
            <Field label="Variant">
              <input
                value={form.variant}
                onChange={(e) => setForm({ ...form, variant: e.target.value })}
                className={inputClass}
                placeholder="Matte Black 16oz"
              />
            </Field>
            <Field label="Unit of Measure" required>
              <input
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className={inputClass}
                placeholder="pcs, boxes, kg"
              />
            </Field>
            <Field label="Preferred Supplier">
              <select
                value={form.defaultSupplierId}
                onChange={(e) => setForm({ ...form, defaultSupplierId: e.target.value })}
                className={selectClass}
              >
                <option value="">Unassigned</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.leadTimeDays}d lead)
                  </option>
                ))}
              </select>
            </Field>
            <Field label={`Unit Cost (${currency})`} required>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.unitCost}
                onChange={(e) => setForm({ ...form, unitCost: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label={`Selling Price (${currency})`}>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E2E6EC]">
            <Field label="Reorder Threshold">
              <input
                type="number"
                min="0"
                value={form.reorderThreshold}
                onChange={(e) => setForm({ ...form, reorderThreshold: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Safety Stock">
              <input
                type="number"
                min="0"
                value={form.safetyStock}
                onChange={(e) => setForm({ ...form, safetyStock: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Default Order Qty">
              <input
                type="number"
                min="0"
                value={form.reorderQty}
                onChange={(e) => setForm({ ...form, reorderQty: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
            <Field label="Target Cover (Days)">
              <input
                type="number"
                min="1"
                max="365"
                value={form.targetCoverDays}
                onChange={(e) => setForm({ ...form, targetCoverDays: e.target.value })}
                className={`${inputClass} font-mono`}
              />
            </Field>
          </div>

          <Field label="Description">
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className={textareaClass}
              placeholder="Optional storage notes or specifications"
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
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
