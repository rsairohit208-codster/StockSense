import React, { useMemo, useState } from 'react';
import { Download, Plus, Search } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import type { MovementType } from '../types';
import { downloadCsv, formatDateTime } from '../utils/format';
import { EmptyState, inputClass, primaryBtnClass, secondaryBtnClass, StatusText } from '../components/ui';

const TYPE_OPTIONS: { value: 'all' | MovementType; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'receive', label: 'Received' },
  { value: 'sale', label: 'Sales' },
  { value: 'transfer', label: 'Transfers' },
  { value: 'return', label: 'Returns' },
  { value: 'damaged', label: 'Damaged' },
  { value: 'adjustment', label: 'Adjustments' },
];

export function MovementsView({ onOpenNewMovement }: { onOpenNewMovement: () => void }) {
  const { movements, canManageInventory } = useStockSense();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | MovementType>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((m) => {
      if (typeFilter !== 'all' && m.type !== typeFilter) return false;
      if (!q) return true;
      return (
        m.productName.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        m.locationName.toLowerCase().includes(q) ||
        (m.reference || '').toLowerCase().includes(q) ||
        (m.reason || '').toLowerCase().includes(q)
      );
    });
  }, [movements, search, typeFilter]);

  const handleExport = () => {
    downloadCsv(
      'stocksense-movements.csv',
      ['Date', 'SKU', 'Product', 'Type', 'Location', 'To Location', 'Qty', 'Prev Qty', 'New Qty', 'Reference', 'Reason', 'Staff'],
      filtered.map((m) => [
        formatDateTime(m.movementDate || m.createdAt),
        m.sku,
        m.productName,
        m.type,
        m.locationName,
        m.toLocationName || '',
        m.quantity,
        m.previousQty,
        m.newQty,
        m.reference || '',
        m.reason || '',
        m.performedByName,
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, ref, reason..."
              className={`${inputClass} pl-9`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F3F6] rounded-lg">
            {TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => setTypeFilter(opt.value)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === opt.value
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button onClick={handleExport} className={secondaryBtnClass} disabled={filtered.length === 0}>
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          {canManageInventory && (
            <button onClick={onOpenNewMovement} className={primaryBtnClass}>
              <Plus className="w-4 h-4" />
              Record Movement
            </button>
          )}
        </div>
      </div>

      {movements.length === 0 ? (
        <EmptyState
          title="No stock movements recorded"
          description="Every receipt, sale, branch transfer, return, damaged item, or adjustment creates an immutable audit record here."
          action={
            canManageInventory && (
              <button onClick={onOpenNewMovement} className={primaryBtnClass}>
                <Plus className="w-4 h-4" />
                Record First Movement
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
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Product / SKU</th>
                  <th className="py-3 px-4 font-medium">Type</th>
                  <th className="py-3 px-4 font-medium">Location</th>
                  <th className="py-3 px-4 font-medium text-right">Qty</th>
                  <th className="py-3 px-4 font-medium text-right">Balance</th>
                  <th className="py-3 px-4 font-medium">Reference &amp; Reason</th>
                  <th className="py-3 px-4 font-medium">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-[#F7F8FA]/80">
                    <td className="py-3 px-4 font-mono text-[#64748B] whitespace-nowrap tabular-nums">
                      {formatDateTime(m.movementDate || m.createdAt)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#111827]">{m.productName}</div>
                      <div className="text-[11px] font-mono text-[#64748B]">{m.sku}</div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={m.type} />
                    </td>
                    <td className="py-3 px-4 text-[#374151] whitespace-nowrap">
                      {m.locationName}
                      {m.toLocationName ? ` → ${m.toLocationName}` : ''}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                      {m.quantity}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                      {m.previousQty} → {m.newQty}
                    </td>
                    <td className="py-3 px-4 text-[#4B5563] max-w-[260px]">
                      {m.reference && <span className="font-mono text-[#111827] mr-1.5">{m.reference}</span>}
                      <span className="text-[#64748B]">{m.reason || '—'}</span>
                    </td>
                    <td className="py-3 px-4 text-[#4B5563] whitespace-nowrap">{m.performedByName}</td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-[#64748B]">
                      No movements match your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
