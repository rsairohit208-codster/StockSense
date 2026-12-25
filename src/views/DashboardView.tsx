import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Plus } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import type { NavSection } from '../types';
import { buildMovementTrend } from '../utils/intelligence';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/format';
import { primaryBtnClass, secondaryBtnClass, StatusText } from '../components/ui';

export function DashboardView({
  onNavigate,
  onOpenNewMovement,
}: {
  onNavigate: (s: NavSection) => void;
  onOpenNewMovement: () => void;
}) {
  const {
    workspace,
    products,
    locations,
    suppliers,
    movements,
    purchaseOrders,
    insights,
    loadingData,
    loadSampleData,
    seeding,
    canManageAdmin,
  } = useStockSense();

  const currency = workspace?.currency || 'USD';

  const metrics = useMemo(() => {
    const totalUnits = insights.reduce((s, i) => s + i.totalQty, 0);
    const totalValue = insights.reduce((s, i) => s + i.stockValue, 0);
    const attentionItems = insights.filter(
      (i) => i.status === 'out_of_stock' || i.status === 'critical' || i.status === 'low'
    );
    const slowMovers = insights.filter((i) => i.status === 'slow_moving');
    const openPOs = purchaseOrders.filter(
      (po) => po.status !== 'received' && po.status !== 'cancelled'
    );
    const openPOValue = openPOs.reduce((s, po) => s + po.totalAmount, 0);
    return {
      totalSkus: products.length,
      totalUnits,
      totalValue,
      attentionCount: attentionItems.length,
      outOfStockCount: attentionItems.filter((i) => i.status === 'out_of_stock').length,
      slowCount: slowMovers.length,
      slowValue: slowMovers.reduce((s, i) => s + i.stockValue, 0),
      openPOCount: openPOs.length,
      openPOValue,
      supplierCount: suppliers.length,
      locationCount: locations.length,
    };
  }, [insights, products, purchaseOrders, suppliers, locations]);

  const trendData = useMemo(() => buildMovementTrend(movements, 14), [movements]);

  const priorityQueue = useMemo(() => {
    const rank: Record<string, number> = { out_of_stock: 0, critical: 1, low: 2, slow_moving: 3, healthy: 4 };
    return insights
      .filter((i) => i.status !== 'healthy')
      .sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9))
      .slice(0, 6);
  }, [insights]);

  const openPOs = useMemo(
    () =>
      purchaseOrders
        .filter((po) => po.status !== 'received' && po.status !== 'cancelled')
        .slice(0, 5),
    [purchaseOrders]
  );

  if (loadingData) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 bg-white border border-[#E2E6EC] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-[#E2E6EC] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (products.length === 0 && locations.length === 0) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-8 lg:p-12">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#0F4C5C] mb-2">New Workspace Ready</p>
          <h2 className="text-2xl font-bold text-[#111827] mb-3">
            Start managing inventory across your locations and suppliers
          </h2>
          <p className="text-sm text-[#4B5563] leading-relaxed mb-6">
            Your StockSense workspace is empty. Load the fictional sample business dataset
            (Harborline Supply Co. — 3 locations, 4 suppliers, 12 products, 14-day movement history,
            and active purchase orders) to explore every chart, alert, and AI insight immediately,
            or add your own records step by step.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {canManageAdmin && (
              <button onClick={loadSampleData} disabled={seeding} className={primaryBtnClass}>
                {seeding ? 'Loading sample data...' : 'Load Sample Business Data'}
              </button>
            )}
            <button onClick={() => onNavigate('products')} className={secondaryBtnClass}>
              <Plus className="w-4 h-4" />
              Add First Product
            </button>
            <button onClick={() => onNavigate('settings')} className={secondaryBtnClass}>
              Set Up Locations
            </button>
          </div>
          <p className="text-xs text-[#64748B] mt-5">
            Sample data uses fictional suppliers and products for demonstration. Forecasts and reorder
            suggestions depend on your recorded movement history.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Row — Single elevation flat grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E6EC] rounded-xl p-5">
          <div className="text-xs font-medium text-[#64748B]">Inventory Valuation</div>
          <div className="mt-2 text-2xl font-semibold font-mono text-[#111827] tabular-nums">
            {formatCurrency(metrics.totalValue, currency)}
          </div>
          <div className="mt-1.5 text-xs text-[#64748B] tabular-nums">
            {formatNumber(metrics.totalUnits)} units · {metrics.totalSkus} SKUs
          </div>
        </div>

        <button
          onClick={() => onNavigate('alerts')}
          className="text-left bg-white border border-[#E2E6EC] hover:border-[#CDD4DE] rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-[#64748B]">Items Needing Attention</div>
          <div className="mt-2 text-2xl font-semibold font-mono text-[#B45309] tabular-nums">
            {metrics.attentionCount}
          </div>
          <div className="mt-1.5 text-xs text-[#64748B] tabular-nums">
            {metrics.outOfStockCount} out of stock · {metrics.slowCount} slow moving
          </div>
        </button>

        <button
          onClick={() => onNavigate('purchase_orders')}
          className="text-left bg-white border border-[#E2E6EC] hover:border-[#CDD4DE] rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-[#64748B]">Open Purchase Orders</div>
          <div className="mt-2 text-2xl font-semibold font-mono text-[#111827] tabular-nums">
            {metrics.openPOCount}
          </div>
          <div className="mt-1.5 text-xs text-[#64748B] tabular-nums">
            {formatCurrency(metrics.openPOValue, currency)} on order
          </div>
        </button>

        <button
          onClick={() => onNavigate('suppliers')}
          className="text-left bg-white border border-[#E2E6EC] hover:border-[#CDD4DE] rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-[#64748B]">Locations &amp; Suppliers</div>
          <div className="mt-2 text-2xl font-semibold font-mono text-[#111827] tabular-nums">
            {metrics.locationCount} / {metrics.supplierCount}
          </div>
          <div className="mt-1.5 text-xs text-[#64748B]">
            Slow-mover value: {formatCurrency(metrics.slowValue, currency)}
          </div>
        </button>
      </section>

      {/* Main Split: Trend Chart + Priority Queue */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-xl p-5 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">Stock Flow (Last 14 Days)</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Daily inbound receipts/returns compared to outgoing sales volume
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#4B5563] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#0F4C5C] inline-block" />
                Outbound Sales
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#15803D] inline-block" />
                Inbound
              </span>
            </div>
          </div>

          <div className="h-64 w-full mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="outFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F4C5C" stopOpacity={0.14} />
                    <stop offset="95%" stopColor="#0F4C5C" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="inFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#15803D" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#15803D" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CDD4DE',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="outbound"
                  name="Outbound Sales"
                  stroke="#0F4C5C"
                  strokeWidth={2}
                  fill="url(#outFill)"
                />
                <Area
                  type="monotone"
                  dataKey="inbound"
                  name="Inbound Receipts"
                  stroke="#15803D"
                  strokeWidth={2}
                  fill="url(#inFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">Action Queue</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Items flagged by threshold or cover rules</p>
            </div>
            <button
              onClick={() => onNavigate('replenishment')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C5C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Replenish
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {priorityQueue.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-[#64748B] py-10">
              All products are currently within healthy thresholds.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E6EC] -mx-5 px-5">
              {priorityQueue.map((item) => (
                <div key={item.product.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#111827] truncate">
                        {item.product.name}
                      </span>
                      <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                        {item.product.sku}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5 line-clamp-1">{item.reasons[0]}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <StatusText status={item.status} />
                    <div className="text-xs font-mono text-[#111827] tabular-nums mt-0.5">
                      {item.availableQty} {item.product.unit}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Bottom Split: Recent Stock Movements + Active POs */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-[#111827]">Recent Stock Movements</h2>
            <div className="flex items-center gap-3">
              <button
                onClick={onOpenNewMovement}
                className="text-xs font-medium text-[#0F4C5C] hover:underline whitespace-nowrap cursor-pointer"
              >
                + Record movement
              </button>
              <button
                onClick={() => onNavigate('movements')}
                className="text-xs font-medium text-[#64748B] hover:text-[#111827] whitespace-nowrap cursor-pointer"
              >
                View all
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F8FA] text-[#64748B] border-b border-[#E2E6EC]">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Product</th>
                  <th className="py-2.5 px-4 font-medium">Type</th>
                  <th className="py-2.5 px-4 font-medium">Location</th>
                  <th className="py-2.5 px-4 font-medium text-right">Qty</th>
                  <th className="py-2.5 px-4 font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {movements.slice(0, 7).map((m) => (
                  <tr key={m.id} className="hover:bg-[#F7F8FA]/70">
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-[#111827] truncate max-w-[200px]">{m.productName}</div>
                      <div className="text-[11px] font-mono text-[#64748B]">{m.sku}</div>
                    </td>
                    <td className="py-2.5 px-4">
                      <StatusText status={m.type} />
                    </td>
                    <td className="py-2.5 px-4 text-[#4B5563] whitespace-nowrap">
                      {m.locationName}
                      {m.toLocationName ? ` → ${m.toLocationName}` : ''}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#111827] tabular-nums whitespace-nowrap">
                      {m.type === 'sale' || m.type === 'damaged' ? '-' : m.type === 'receive' || m.type === 'return' ? '+' : ''}
                      {m.quantity}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                      {formatDateTime(m.movementDate || m.createdAt)}
                    </td>
                  </tr>
                ))}
                {movements.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#64748B]">
                      No stock movements recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-[#111827]">Open Purchase Orders</h2>
            <button
              onClick={() => onNavigate('purchase_orders')}
              className="text-xs font-medium text-[#0F4C5C] hover:underline whitespace-nowrap cursor-pointer"
            >
              Manage POs
            </button>
          </div>
          {openPOs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              No active purchase orders. Create one from Replenishment or Purchase Orders.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E6EC]">
              {openPOs.map((po) => (
                <div key={po.id} className="px-5 py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#111827]">{po.poNumber}</span>
                      <span className="text-[#CBD5E1]">·</span>
                      <StatusText status={po.status} />
                    </div>
                    <div className="text-xs text-[#4B5563] mt-0.5 truncate">{po.supplierName}</div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">
                      To {po.locationName}
                      {po.expectedDate ? ` · Expected ${po.expectedDate}` : ''}
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs font-semibold text-[#111827] tabular-nums shrink-0">
                    {formatCurrency(po.totalAmount, currency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
