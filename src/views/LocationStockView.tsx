import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Search } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import type { Product } from '../types';
import { formatNumber } from '../utils/format';
import { EmptyState, inputClass, primaryBtnClass, StatusText } from '../components/ui';

export function LocationStockView({
  onOpenTransfer,
  onNavigateSettings,
}: {
  onOpenTransfer: (product?: Product) => void;
  onNavigateSettings: () => void;
}) {
  const { locations, insights } = useStockSense();
  const [search, setSearch] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);

  const activeLocations = useMemo(() => locations.filter((l) => l.active), [locations]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return insights.filter((ins) => {
      if (onlyLow && ins.status === 'healthy') return false;
      if (!q) return true;
      return (
        ins.product.name.toLowerCase().includes(q) ||
        ins.product.sku.toLowerCase().includes(q) ||
        ins.product.category.toLowerCase().includes(q)
      );
    });
  }, [insights, search, onlyLow]);

  if (activeLocations.length === 0) {
    return (
      <EmptyState
        title="No active storage locations configured"
        description="Add warehouses, retail branches, or storage areas to view branch-level stock balances and record inter-branch transfers."
        action={
          <button onClick={onNavigateSettings} className={primaryBtnClass}>
            Add Locations
          </button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU or product..."
              className={`${inputClass} pl-9`}
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#F1F3F6] rounded-lg">
            <button
              onClick={() => setOnlyLow(false)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                !onlyLow ? 'bg-white text-[#111827] shadow-sm' : 'text-[#64748B] hover:text-[#111827]'
              }`}
            >
              All SKUs
            </button>
            <button
              onClick={() => setOnlyLow(true)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                onlyLow ? 'bg-white text-[#111827] shadow-sm' : 'text-[#64748B] hover:text-[#111827]'
              }`}
            >
              Flagged Only
            </button>
          </div>
        </div>
        <button onClick={() => onOpenTransfer()} className={primaryBtnClass}>
          <ArrowLeftRight className="w-4 h-4" />
          Transfer Stock
        </button>
      </div>

      {/* Location summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {activeLocations.map((loc) => {
          const totalUnits = insights.reduce((sum, ins) => {
            const match = ins.byLocation.find((b) => b.locationId === loc.id);
            return sum + (match?.quantity || 0);
          }, 0);
          const zeroCount = insights.filter((ins) => {
            const match = ins.byLocation.find((b) => b.locationId === loc.id);
            return (match?.quantity || 0) === 0;
          }).length;
          return (
            <div key={loc.id} className="bg-white border border-[#E2E6EC] rounded-xl p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#111827] truncate">{loc.name}</h3>
                <span className="text-[11px] font-mono text-[#64748B]">{loc.code}</span>
              </div>
              <div className="text-xs text-[#64748B] mt-0.5 capitalize">
                {loc.type}
                {loc.managerName ? ` · Manager: ${loc.managerName}` : ''}
              </div>
              <div className="mt-3 pt-3 border-t border-[#E2E6EC] flex items-center justify-between text-xs tabular-nums">
                <span className="font-mono font-semibold text-[#111827]">
                  {formatNumber(totalUnits)} units on hand
                </span>
                <span className={zeroCount > 0 ? 'text-[#B91C1C] font-medium' : 'text-[#15803D]'}>
                  {zeroCount} SKUs at 0
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Matrix table */}
      <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F8FA] text-[#64748B] border-b border-[#E2E6EC]">
              <tr>
                <th className="py-3 px-4 font-medium">Product</th>
                {activeLocations.map((loc) => (
                  <th key={loc.id} className="py-3 px-4 font-medium text-right whitespace-nowrap">
                    {loc.name}
                  </th>
                ))}
                <th className="py-3 px-4 font-medium text-right">Total</th>
                <th className="py-3 px-4 font-medium text-right">On Order</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {rows.map((ins) => (
                <tr key={ins.product.id} className="hover:bg-[#F7F8FA]/80">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#111827]">{ins.product.name}</div>
                    <div className="text-[11px] font-mono text-[#64748B]">{ins.product.sku}</div>
                  </td>
                  {activeLocations.map((loc) => {
                    const entry = ins.byLocation.find((b) => b.locationId === loc.id);
                    const qty = entry?.quantity ?? 0;
                    const isLow = entry ? qty <= entry.minThreshold : qty === 0;
                    return (
                      <td
                        key={loc.id}
                        className={`py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                          qty === 0
                            ? 'text-[#B91C1C] font-semibold'
                            : isLow
                            ? 'text-[#B45309] font-medium'
                            : 'text-[#111827]'
                        }`}
                      >
                        {formatNumber(qty)}
                      </td>
                    );
                  })}
                  <td className="py-3 px-4 text-right font-mono font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                    {formatNumber(ins.totalQty)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[#0F4C5C] tabular-nums whitespace-nowrap">
                    {ins.incomingPOQty > 0 ? `+${formatNumber(ins.incomingPOQty)}` : '—'}
                  </td>
                  <td className="py-3 px-4">
                    <StatusText status={ins.status} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => onOpenTransfer(ins.product)}
                      className="text-[11px] font-medium text-[#0F4C5C] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Transfer
                    </button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={activeLocations.length + 4} className="py-8 text-center text-[#64748B]">
                    No matching products found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
