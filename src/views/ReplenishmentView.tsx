import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import { createPurchaseOrder } from '../services/firestoreService';
import { computeProductInsights } from '../utils/intelligence';
import { formatCurrency } from '../utils/format';
import { EmptyState, inputClass, primaryBtnClass, secondaryBtnClass, StatusText } from '../components/ui';

export function ReplenishmentView({ onPOCreated }: { onPOCreated: () => void }) {
  const {
    workspace,
    firebaseUser,
    profile,
    products,
    stockLevels,
    movements,
    suppliers,
    locations,
    purchaseOrders,
    canManageProcurement,
    showToast,
  } = useStockSense();

  const currency = workspace?.currency || 'USD';

  const [targetCoverDays, setTargetCoverDays] = useState<number>(workspace?.defaultTargetCoverDays || 21);
  const [bufferDays, setBufferDays] = useState<number>(workspace?.defaultBufferDays || 3);
  const [demandMultiplier, setDemandMultiplier] = useState<number>(1);
  const [destLocationId, setDestLocationId] = useState<string>('');
  const [qtyOverrides, setQtyOverrides] = useState<Record<string, number>>({});
  const [creatingId, setCreatingId] = useState<string | null>(null);

  const activeLocations = useMemo(() => locations.filter((l) => l.active), [locations]);
  const selectedLocationId = destLocationId || activeLocations[0]?.id || '';

  const recalculated = useMemo(() => {
    return computeProductInsights(products, stockLevels, movements, suppliers, locations, purchaseOrders, {
      targetCoverDays,
      leadTimeBufferDays: bufferDays,
      demandMultiplier,
      slowMoverDays: workspace?.slowMoverDays || 28,
    });
  }, [products, stockLevels, movements, suppliers, locations, purchaseOrders, targetCoverDays, bufferDays, demandMultiplier, workspace]);

  const candidates = useMemo(() => {
    return recalculated
      .filter((i) => i.recommendedQty > 0 || ['out_of_stock', 'critical', 'low'].includes(i.status))
      .sort((a, b) => {
        const rank: Record<string, number> = { out_of_stock: 0, critical: 1, low: 2, healthy: 3, slow_moving: 4 };
        return (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
      });
  }, [recalculated]);

  const handleReset = () => {
    setTargetCoverDays(workspace?.defaultTargetCoverDays || 21);
    setBufferDays(workspace?.defaultBufferDays || 3);
    setDemandMultiplier(1);
    setQtyOverrides({});
  };

  const handleCreateDraftPO = async (productId: string) => {
    if (!workspace || !firebaseUser || !profile) return;
    const item = candidates.find((c) => c.product.id === productId);
    if (!item) return;

    const supplier = suppliers.find((s) => s.id === item.product.defaultSupplierId) || suppliers[0];
    const location = activeLocations.find((l) => l.id === selectedLocationId);

    if (!supplier) {
      showToast('Assign a supplier to this product before creating a purchase order.', 'error');
      return;
    }
    if (!location) {
      showToast('Add an active receiving location first.', 'error');
      return;
    }

    const orderQty = Math.max(1, Math.round(qtyOverrides[productId] ?? (item.recommendedQty || item.product.reorderQty || 10)));
    const expected = new Date(Date.now() + (supplier.leadTimeDays + bufferDays) * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const poNumber = `PO-${new Date().getFullYear()}-${String(purchaseOrders.length + 106).padStart(3, '0')}`;

    setCreatingId(productId);
    try {
      await createPurchaseOrder({
        workspaceId: workspace.id,
        poNumber,
        supplier,
        location,
        status: 'draft',
        expectedDate: expected,
        items: [
          {
            productId: item.product.id,
            sku: item.product.sku,
            productName: item.product.name,
            orderedQty: orderQty,
            receivedQty: 0,
            unitCost: item.product.unitCost,
          },
        ],
        rationale: `Assumptions: ${targetCoverDays}d target cover, ${bufferDays}d lead-time buffer, ${demandMultiplier.toFixed(1)}x demand. ${item.reasons[0] || ''}`,
        notes: 'Created from Replenishment Planner for manager approval.',
        actor: { uid: firebaseUser.uid, displayName: profile.displayName },
      });
      showToast(`Draft ${poNumber} created for ${orderQty} ${item.product.unit} of ${item.product.sku}.`);
      onPOCreated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create purchase order.', 'error');
    } finally {
      setCreatingId(null);
    }
  };

  const totalSuggestedSpend = useMemo(() => {
    return candidates.reduce((sum, c) => {
      const q = qtyOverrides[c.product.id] ?? c.recommendedQty;
      return sum + Math.max(0, q) * c.product.unitCost;
    }, 0);
  }, [candidates, qtyOverrides]);

  return (
    <div className="space-y-6">
      {/* Editable Assumptions Bar — StockSense's differentiator */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">Replenishment Assumptions</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Adjust cover days, lead-time buffer, or demand factor to recalculate suggested order quantities in real time. Managers review and approve every order.
            </p>
          </div>
          <button onClick={handleReset} className={secondaryBtnClass}>
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-2 border-t border-[#E2E6EC]">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-[#374151]">Target Cover</span>
              <span className="font-mono font-semibold text-[#0F4C5C] tabular-nums">{targetCoverDays} days</span>
            </div>
            <input
              type="range"
              min={7}
              max={60}
              value={targetCoverDays}
              onChange={(e) => setTargetCoverDays(Number(e.target.value))}
              className="w-full accent-[#0F4C5C]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-[#374151]">Lead-Time Buffer</span>
              <span className="font-mono font-semibold text-[#0F4C5C] tabular-nums">+{bufferDays} days</span>
            </div>
            <input
              type="range"
              min={0}
              max={14}
              value={bufferDays}
              onChange={(e) => setBufferDays(Number(e.target.value))}
              className="w-full accent-[#0F4C5C]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-[#374151]">Demand Factor</span>
              <span className="font-mono font-semibold text-[#0F4C5C] tabular-nums">{demandMultiplier.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={demandMultiplier}
              onChange={(e) => setDemandMultiplier(Number(e.target.value))}
              className="w-full accent-[#0F4C5C]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#374151] mb-1.5">
              Receiving Location
            </label>
            <select
              value={selectedLocationId}
              onChange={(e) => setDestLocationId(e.target.value)}
              className={inputClass}
            >
              {activeLocations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.code})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3 text-xs text-[#4B5563]">
          <span>
            <strong className="text-[#111827] tabular-nums">{candidates.length}</strong> items flagged under current assumptions
          </span>
          <span className="font-mono tabular-nums">
            Estimated total draft spend: <strong className="text-[#111827]">{formatCurrency(totalSuggestedSpend, currency)}</strong>
          </span>
        </div>
      </section>

      {candidates.length === 0 ? (
        <EmptyState
          title="No replenishment orders needed right now"
          description="Try increasing Target Cover or the Demand Factor above to test seasonal surges, or check back after recording additional sales."
        />
      ) : (
        <div className="space-y-3">
          {candidates.map((item) => {
            const overrideQty = qtyOverrides[item.product.id] ?? (item.recommendedQty || item.product.reorderQty);
            const estCost = Math.max(0, overrideQty) * item.product.unitCost;

            return (
              <div key={item.product.id} className="bg-white border border-[#E2E6EC] rounded-xl p-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                  <div className="space-y-2.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusText status={item.status} />
                      <span className="text-[#CBD5E1]">·</span>
                      <h3 className="text-sm font-semibold text-[#111827]">{item.product.name}</h3>
                      <span className="text-xs font-mono text-[#64748B]">{item.product.sku}</span>
                    </div>

                    <div className="text-xs text-[#4B5563] leading-relaxed">
                      <span className="font-medium text-[#111827]">Why flagged: </span>
                      {item.reasons.join(' ')}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-2.5 border-y border-[#E2E6EC] text-xs tabular-nums">
                      <div>
                        <div className="text-[#64748B]">Available / On Order</div>
                        <div className="font-mono font-semibold text-[#111827] mt-0.5">
                          {item.availableQty} / +{item.incomingPOQty} {item.product.unit}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#64748B]">Adj. Daily Demand</div>
                        <div className="font-mono font-semibold text-[#111827] mt-0.5">
                          {item.avgDailyDemand.toFixed(2)} / day
                        </div>
                      </div>
                      <div>
                        <div className="text-[#64748B]">Est. Days of Cover</div>
                        <div className="font-mono font-semibold text-[#111827] mt-0.5">
                          {item.daysOfCover !== null ? `${item.daysOfCover} days` : 'Limited history'}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#64748B]">Supplier Lead Time</div>
                        <div className="font-mono font-semibold text-[#111827] mt-0.5">
                          {item.supplierLeadTimeDays}d + {bufferDays}d buffer
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748B]">
                      <span>Supplier: {item.product.defaultSupplierName || 'Unassigned'}</span>
                      {item.byLocation.map((loc) => (
                        <span key={loc.locationId} className="font-mono tabular-nums">
                          {loc.locationName}: {loc.quantity}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Action Box */}
                  <div className="lg:w-64 shrink-0 space-y-3 lg:pl-5 lg:border-l border-[#E2E6EC]">
                    <div>
                      <label className="block text-xs font-medium text-[#374151] mb-1">
                        Order Quantity ({item.product.unit})
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={overrideQty}
                        onChange={(e) =>
                          setQtyOverrides({
                            ...qtyOverrides,
                            [item.product.id]: Math.max(1, Math.round(Number(e.target.value) || 0)),
                          })
                        }
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="text-[#64748B]">Est. PO Cost</span>
                      <span className="font-mono font-semibold text-[#111827]">
                        {formatCurrency(estCost, currency)}
                      </span>
                    </div>
                    {canManageProcurement ? (
                      <button
                        onClick={() => handleCreateDraftPO(item.product.id)}
                        disabled={creatingId === item.product.id}
                        className={`${primaryBtnClass} w-full`}
                      >
                        {creatingId === item.product.id ? 'Creating...' : 'Create Draft PO'}
                      </button>
                    ) : (
                      <div className="text-[11px] text-[#64748B]">
                        Purchasing or manager role required to create POs.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-xs text-[#64748B]">
        Note: Suggested quantities are derived from recorded sales movements and supplier lead times. They are intended to assist purchasing teams and do not account for unrecorded promotions or supply disruptions.
      </p>
    </div>
  );
}
