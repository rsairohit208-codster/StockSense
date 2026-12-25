import React, { useMemo, useState } from 'react';
import { PackageCheck, Plus, Trash2 } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import {
  createPurchaseOrder,
  receivePurchaseOrderGoods,
  updatePOStatus,
} from '../services/firestoreService';
import type { POStatus, PurchaseOrder, PurchaseOrderItem } from '../types';
import { formatCurrency, formatDate } from '../utils/format';
import {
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

export function PurchaseOrdersView() {
  const {
    workspace,
    firebaseUser,
    profile,
    purchaseOrders,
    suppliers,
    locations,
    products,
    canManageProcurement,
    canManageInventory,
    showToast,
  } = useStockSense();
  const currency = workspace?.currency || 'USD';
  const activeLocations = useMemo(() => locations.filter((l) => l.active), [locations]);

  const [statusFilter, setStatusFilter] = useState<'all' | POStatus>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [receivingPO, setReceivingPO] = useState<PurchaseOrder | null>(null);
  const [receiveCounts, setReceiveCounts] = useState<Record<string, number>>({});
  const [receiveNote, setReceiveNote] = useState('');
  const [saving, setSaving] = useState(false);

  // Create form state
  const [supplierId, setSupplierId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<{ productId: string; qty: number; unitCost: number }[]>([]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return purchaseOrders;
    return purchaseOrders.filter((po) => po.status === statusFilter);
  }, [purchaseOrders, statusFilter]);

  const openCreate = () => {
    const sup = suppliers[0];
    setSupplierId(sup?.id || '');
    setLocationId(activeLocations[0]?.id || '');
    const lead = sup?.leadTimeDays ?? 7;
    setExpectedDate(new Date(Date.now() + lead * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
    setNotes('');
    setLineItems(
      products[0]
        ? [{ productId: products[0].id, qty: Math.max(10, products[0].reorderQty || 20), unitCost: products[0].unitCost }]
        : []
    );
    setCreateOpen(true);
  };

  const handleAddLine = () => {
    if (!products[0]) return;
    setLineItems([
      ...lineItems,
      { productId: products[0].id, qty: 10, unitCost: products[0].unitCost },
    ]);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !firebaseUser || !profile) return;
    const sup = suppliers.find((s) => s.id === supplierId);
    const loc = activeLocations.find((l) => l.id === locationId);
    if (!sup || !loc) {
      showToast('Select both a supplier and a receiving location.', 'error');
      return;
    }
    const items: PurchaseOrderItem[] = [];
    for (const line of lineItems) {
      const prod = products.find((p) => p.id === line.productId);
      if (!prod || line.qty <= 0) continue;
      items.push({
        productId: prod.id,
        sku: prod.sku,
        productName: prod.name,
        orderedQty: Math.round(line.qty),
        receivedQty: 0,
        unitCost: Math.max(0, Number(line.unitCost) || 0),
      });
    }
    if (items.length === 0) {
      showToast('Add at least one line item with quantity above zero.', 'error');
      return;
    }

    const poNumber = `PO-${new Date().getFullYear()}-${String(purchaseOrders.length + 106).padStart(3, '0')}`;
    setSaving(true);
    try {
      await createPurchaseOrder({
        workspaceId: workspace.id,
        poNumber,
        supplier: sup,
        location: loc,
        items,
        status: 'draft',
        expectedDate,
        notes,
        rationale: 'Manually created purchase order.',
        actor: { uid: firebaseUser.uid, displayName: profile.displayName },
      });
      showToast(`Purchase order ${poNumber} created.`);
      setCreateOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create PO.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openReceive = (po: PurchaseOrder) => {
    const initial: Record<string, number> = {};
    po.items.forEach((it) => {
      initial[it.productId] = Math.max(0, it.orderedQty - (it.receivedQty || 0));
    });
    setReceiveCounts(initial);
    setReceiveNote('');
    setReceivingPO(po);
  };

  const handleConfirmReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace || !firebaseUser || !profile || !receivingPO) return;
    const totalNow = Object.values(receiveCounts).reduce((a, b) => a + Math.max(0, b), 0);
    if (totalNow <= 0) {
      showToast('Enter at least 1 unit received.', 'error');
      return;
    }
    setSaving(true);
    try {
      await receivePurchaseOrderGoods({
        workspaceId: workspace.id,
        po: receivingPO,
        receivedByProduct: receiveCounts,
        note: receiveNote.trim() || undefined,
        actor: { uid: firebaseUser.uid, displayName: profile.displayName },
      });
      showToast(`Goods received for ${receivingPO.poNumber}. Stock levels updated.`);
      setReceivingPO(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not receive goods.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (po: PurchaseOrder, next: POStatus) => {
    if (!workspace) return;
    try {
      await updatePOStatus(workspace.id, po.id, next);
      showToast(`${po.poNumber} marked as ${next.replace('_', ' ')}.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F3F6] rounded-lg">
          {[
            { id: 'all', label: 'All' },
            { id: 'draft', label: 'Draft' },
            { id: 'ordered', label: 'Ordered' },
            { id: 'in_transit', label: 'In Transit' },
            { id: 'partial', label: 'Partial' },
            { id: 'received', label: 'Received' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id as typeof statusFilter)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id ? 'bg-white text-[#111827] shadow-sm' : 'text-[#64748B] hover:text-[#111827]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {canManageProcurement && (
          <button
            onClick={openCreate}
            disabled={suppliers.length === 0 || activeLocations.length === 0 || products.length === 0}
            className={primaryBtnClass}
          >
            <Plus className="w-4 h-4" />
            New Purchase Order
          </button>
        )}
      </div>

      {purchaseOrders.length === 0 ? (
        <EmptyState
          title="No purchase orders yet"
          description="Create purchase orders manually or from the Replenishment Planner, track them through delivery, and confirm goods received to update stock automatically."
          action={
            canManageProcurement && suppliers.length > 0 && products.length > 0 && (
              <button onClick={openCreate} className={primaryBtnClass}>
                <Plus className="w-4 h-4" />
                Create First PO
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((po) => {
            const isTerminal = po.status === 'received' || po.status === 'cancelled';
            return (
              <div key={po.id} className="bg-white border border-[#E2E6EC] rounded-xl p-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-[#111827]">{po.poNumber}</span>
                      <span className="text-[#CBD5E1]">·</span>
                      <StatusText status={po.status} />
                      <span className="text-[#CBD5E1]">·</span>
                      <span className="text-xs text-[#64748B]">Created {formatDate(po.createdAt)}</span>
                    </div>

                    <div className="text-xs text-[#4B5563]">
                      Supplier: <strong className="text-[#111827]">{po.supplierName}</strong> · Destination: {po.locationName}
                      {po.expectedDate ? ` · Expected: ${po.expectedDate}` : ''}
                    </div>

                    {po.rationale && (
                      <div className="text-xs text-[#64748B] italic">{po.rationale}</div>
                    )}

                    <div className="overflow-x-auto pt-2">
                      <table className="w-full text-left text-xs border-t border-[#E2E6EC]">
                        <thead className="text-[#64748B]">
                          <tr>
                            <th className="py-2 pr-3 font-medium">Item</th>
                            <th className="py-2 px-3 font-medium text-right">Ordered</th>
                            <th className="py-2 px-3 font-medium text-right">Received</th>
                            <th className="py-2 px-3 font-medium text-right">Unit Cost</th>
                            <th className="py-2 pl-3 font-medium text-right">Line Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F3F6]">
                          {po.items.map((it) => (
                            <tr key={it.productId}>
                              <td className="py-2 pr-3">
                                <span className="font-medium text-[#111827]">{it.productName}</span>
                                <span className="ml-2 font-mono text-[11px] text-[#64748B]">{it.sku}</span>
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums">{it.orderedQty}</td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums text-[#15803D]">
                                {it.receivedQty || 0}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums">
                                {formatCurrency(it.unitCost, currency)}
                              </td>
                              <td className="py-2 pl-3 text-right font-mono tabular-nums">
                                {formatCurrency(it.orderedQty * it.unitCost, currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="lg:w-52 shrink-0 flex flex-col items-stretch gap-2 lg:pl-5 lg:border-l border-[#E2E6EC]">
                    <div className="text-xs text-[#64748B]">Order Total</div>
                    <div className="text-lg font-mono font-semibold text-[#111827] tabular-nums mb-1">
                      {formatCurrency(po.totalAmount, currency)}
                    </div>

                    {!isTerminal && canManageProcurement && po.status === 'draft' && (
                      <button
                        onClick={() => handleStatusChange(po, 'ordered')}
                        className={secondaryBtnClass}
                      >
                        Mark as Ordered
                      </button>
                    )}
                    {!isTerminal && canManageProcurement && po.status === 'ordered' && (
                      <button
                        onClick={() => handleStatusChange(po, 'in_transit')}
                        className={secondaryBtnClass}
                      >
                        Mark In Transit
                      </button>
                    )}
                    {!isTerminal && canManageInventory && (
                      <button onClick={() => openReceive(po)} className={primaryBtnClass}>
                        <PackageCheck className="w-4 h-4" />
                        Receive Goods
                      </button>
                    )}
                    {!isTerminal && canManageProcurement && (
                      <button
                        onClick={() => handleStatusChange(po, 'cancelled')}
                        className="text-xs text-[#B91C1C] hover:underline py-1 cursor-pointer"
                      >
                        Cancel PO
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create PO Modal */}
      <Modal
        open={createOpen}
        title="New Purchase Order"
        subtitle="Creates a draft PO for supplier coordination and manager approval."
        onClose={() => setCreateOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Supplier" required>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className={selectClass}
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Receiving Location" required>
              <select
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className={selectClass}
              >
                {activeLocations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Expected Delivery">
              <input
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                className={inputClass}
              />
            </Field>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#E2E6EC]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#374151]">Line Items</span>
              <button
                type="button"
                onClick={handleAddLine}
                className="text-xs font-medium text-[#0F4C5C] hover:underline cursor-pointer"
              >
                + Add line
              </button>
            </div>
            {lineItems.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={line.productId}
                  onChange={(e) => {
                    const p = products.find((x) => x.id === e.target.value);
                    const next = [...lineItems];
                    next[idx] = { ...line, productId: e.target.value, unitCost: p?.unitCost ?? 0 };
                    setLineItems(next);
                  }}
                  className={`${selectClass} col-span-6`}
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={line.qty}
                  onChange={(e) => {
                    const next = [...lineItems];
                    next[idx] = { ...line, qty: Number(e.target.value) || 1 };
                    setLineItems(next);
                  }}
                  className={`${inputClass} col-span-2 font-mono`}
                  placeholder="Qty"
                />
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={line.unitCost}
                  onChange={(e) => {
                    const next = [...lineItems];
                    next[idx] = { ...line, unitCost: Number(e.target.value) || 0 };
                    setLineItems(next);
                  }}
                  className={`${inputClass} col-span-3 font-mono`}
                  placeholder="Cost"
                />
                <button
                  type="button"
                  onClick={() => setLineItems(lineItems.filter((_, i) => i !== idx))}
                  className="col-span-1 flex justify-center text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                  aria-label="Remove line"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <Field label="Notes">
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={textareaClass}
              placeholder="Delivery instructions or supplier reference"
            />
          </Field>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E6EC]">
            <button type="button" onClick={() => setCreateOpen(false)} className={secondaryBtnClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={primaryBtnClass}>
              {saving ? 'Creating...' : 'Create Draft PO'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Receive Goods Modal */}
      <Modal
        open={Boolean(receivingPO)}
        title={receivingPO ? `Receive Goods · ${receivingPO.poNumber}` : 'Receive Goods'}
        subtitle={receivingPO ? `Confirm delivered quantities for ${receivingPO.locationName}. Stock balances and movement logs update atomically.` : ''}
        onClose={() => setReceivingPO(null)}
        maxWidthClass="max-w-lg"
      >
        {receivingPO && (
          <form onSubmit={handleConfirmReceipt} className="space-y-4">
            <div className="divide-y divide-[#E2E6EC]">
              {receivingPO.items.map((it) => {
                const remaining = Math.max(0, it.orderedQty - (it.receivedQty || 0));
                return (
                  <div key={it.productId} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#111827] truncate">{it.productName}</div>
                      <div className="text-xs text-[#64748B] font-mono tabular-nums">
                        {it.sku} · Ordered {it.orderedQty} · Already received {it.receivedQty || 0}
                      </div>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={remaining}
                      value={receiveCounts[it.productId] ?? 0}
                      onChange={(e) =>
                        setReceiveCounts({
                          ...receiveCounts,
                          [it.productId]: Math.max(0, Math.min(remaining, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-24 h-9 px-3 text-sm font-mono text-right bg-white border border-[#CDD4DE] rounded-lg"
                    />
                  </div>
                );
              })}
            </div>

            <Field label="Receiving Note">
              <input
                value={receiveNote}
                onChange={(e) => setReceiveNote(e.target.value)}
                className={inputClass}
                placeholder="e.g. Received in good condition at dock B"
              />
            </Field>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E6EC]">
              <button type="button" onClick={() => setReceivingPO(null)} className={secondaryBtnClass}>
                Cancel
              </button>
              <button type="submit" disabled={saving} className={primaryBtnClass}>
                {saving ? 'Updating Stock...' : 'Confirm Goods Received'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
