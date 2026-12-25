import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import { buildDemandForecast } from '../utils/intelligence';
import { downloadCsv, formatCurrency, formatNumber } from '../utils/format';
import { EmptyState, secondaryBtnClass } from '../components/ui';

export function AnalyticsView() {
  const { workspace, insights, movements, suppliers } = useStockSense();
  const currency = workspace?.currency || 'USD';

  const forecastData = useMemo(() => buildDemandForecast(movements, 14, 7), [movements]);

  const categoryValuation = useMemo(() => {
    const map = new Map<string, number>();
    insights.forEach((ins) => {
      map.set(ins.product.category, (map.get(ins.product.category) || 0) + ins.stockValue);
    });
    return Array.from(map.entries())
      .map(([category, value]) => ({ category, value: Math.round(value) }))
      .sort((a, b) => b.value - a.value);
  }, [insights]);

  const fastMovers = useMemo(
    () =>
      [...insights]
        .filter((i) => i.unitsSold30d > 0)
        .sort((a, b) => b.unitsSold30d - a.unitsSold30d)
        .slice(0, 6),
    [insights]
  );

  const slowMovers = useMemo(
    () =>
      [...insights]
        .filter((i) => i.status === 'slow_moving' || (i.unitsSold30d === 0 && i.totalQty > 0))
        .sort((a, b) => b.stockValue - a.stockValue)
        .slice(0, 6),
    [insights]
  );

  const handleExportReport = () => {
    downloadCsv(
      'stocksense-analytics-report.csv',
      ['SKU', 'Product', 'Category', 'Available Qty', 'Value', '30d Sales', 'Avg Daily Demand', 'Est Cover Days', 'Days Since Move', 'Status'],
      insights.map((i) => [
        i.product.sku,
        i.product.name,
        i.product.category,
        i.availableQty,
        i.stockValue.toFixed(2),
        i.unitsSold30d,
        i.avgDailyDemand,
        i.daysOfCover ?? 'N/A',
        i.daysSinceLastMove,
        i.status,
      ])
    );
  };

  if (insights.length === 0) {
    return (
      <EmptyState
        title="No analytics data available yet"
        description="Once you add products and record sales or receipts, StockSense will chart inventory valuation, demand forecasts, fast-moving items, and slow-moving stock."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[#64748B] max-w-2xl">
          Forecasts use a transparent linear trend over the last 14 days of recorded sales movements. Accuracy depends on data completeness and can be affected by seasonality or one-off orders.
        </p>
        <button onClick={handleExportReport} className={secondaryBtnClass}>
          <Download className="w-4 h-4" />
          Export Report CSV
        </button>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-xl p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#111827]">Demand Trend &amp; 7-Day Estimate</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Actual daily outbound units vs linear projection</p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#4B5563] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#0F4C5C] inline-block" />
                Actual
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-0.5 bg-[#B45309] inline-block" />
                Projected
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecastData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CDD4DE',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="actual"
                  name="Actual Sales"
                  stroke="#0F4C5C"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="forecast"
                  name="Projected Sales"
                  stroke="#B45309"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={{ r: 2.5 }}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-[#111827]">Valuation by Category</h2>
            <p className="text-xs text-[#64748B] mt-0.5">Current stock cost basis across categories</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryValuation} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EC" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  dataKey="category"
                  type="category"
                  width={100}
                  tick={{ fontSize: 11, fill: '#374151' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => formatCurrency(Number(v ?? 0), currency)}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #CDD4DE',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="value" name="Stock Value" fill="#0F4C5C" radius={[0, 4, 4, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Fast vs Slow movers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E6EC]">
            <h2 className="text-base font-semibold text-[#111827]">Fast-Moving Products (30d)</h2>
            <p className="text-xs text-[#64748B] mt-0.5">Highest recorded outbound sales volume</p>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F8FA] text-[#64748B] border-b border-[#E2E6EC]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Product</th>
                <th className="py-2.5 px-4 font-medium text-right">30d Sold</th>
                <th className="py-2.5 px-4 font-medium text-right">On Hand</th>
                <th className="py-2.5 px-4 font-medium text-right">Est. Cover</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {fastMovers.map((i) => (
                <tr key={i.product.id}>
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-[#111827]">{i.product.name}</div>
                    <div className="font-mono text-[11px] text-[#64748B]">{i.product.sku}</div>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#15803D] tabular-nums">
                    {formatNumber(i.unitsSold30d)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatNumber(i.availableQty)}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#4B5563]">
                    {i.daysOfCover !== null ? `${i.daysOfCover}d` : '—'}
                  </td>
                </tr>
              ))}
              {fastMovers.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-[#64748B]">
                    Record sales movements to surface fast-moving products.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E6EC]">
            <h2 className="text-base font-semibold text-[#111827]">Slow-Moving Inventory</h2>
            <p className="text-xs text-[#64748B] mt-0.5">Stock with no recorded sales tying up working capital</p>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F8FA] text-[#64748B] border-b border-[#E2E6EC]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Product</th>
                <th className="py-2.5 px-4 font-medium text-right">Qty</th>
                <th className="py-2.5 px-4 font-medium text-right">Idle</th>
                <th className="py-2.5 px-4 font-medium text-right">Capital Tied</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {slowMovers.map((i) => (
                <tr key={i.product.id}>
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-[#111827]">{i.product.name}</div>
                    <div className="font-mono text-[11px] text-[#64748B]">{i.product.sku}</div>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatNumber(i.totalQty)}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-[#B45309] tabular-nums">
                    {i.daysSinceLastMove}d
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#111827] tabular-nums">
                    {formatCurrency(i.stockValue, currency)}
                  </td>
                </tr>
              ))}
              {slowMovers.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-[#64748B]">
                    No slow-moving stock detected.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Supplier performance */}
      <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E6EC]">
          <h2 className="text-base font-semibold text-[#111827]">Supplier Lead Times &amp; Reliability</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F8FA] text-[#64748B] border-b border-[#E2E6EC]">
              <tr>
                <th className="py-2.5 px-4 font-medium">Supplier</th>
                <th className="py-2.5 px-4 font-medium">Terms</th>
                <th className="py-2.5 px-4 font-medium text-right">Lead Time</th>
                <th className="py-2.5 px-4 font-medium text-right">On-Time Rate</th>
                <th className="py-2.5 px-4 font-medium text-right">Linked SKUs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {suppliers.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 px-4 font-medium text-[#111827]">{s.name}</td>
                  <td className="py-2.5 px-4 text-[#64748B]">{s.paymentTerms || '—'}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{s.leadTimeDays} days</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#15803D]">
                    {s.onTimeRate ?? 92}%
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {insights.filter((i) => i.product.defaultSupplierId === s.id).length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
