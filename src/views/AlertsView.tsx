import React, { useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import { acknowledgeAlert, clearAlertAck } from '../services/firestoreService';
import { formatCurrency, formatDateTime } from '../utils/format';
import { EmptyState, secondaryBtnClass, StatusText } from '../components/ui';

export function AlertsView({ onGoReplenish }: { onGoReplenish: () => void }) {
  const { workspace, firebaseUser, profile, insights, alertAcks, canManageInventory, showToast } = useStockSense();
  const [filter, setFilter] = useState<'active' | 'low' | 'slow' | 'acked'>('active');
  const currency = workspace?.currency || 'USD';

  const ackMap = useMemo(() => {
    const m = new Map<string, (typeof alertAcks)[number]>();
    alertAcks.forEach((a) => m.set(a.id, a));
    return m;
  }, [alertAcks]);

  const flagged = useMemo(() => {
    return insights
      .filter((i) => i.status !== 'healthy')
      .map((ins) => {
        const ackId = `${ins.product.id}__${ins.status}`;
        return { ins, ackId, ack: ackMap.get(ackId) };
      });
  }, [insights, ackMap]);

  const visible = useMemo(() => {
    if (filter === 'active') return flagged.filter((f) => !f.ack);
    if (filter === 'low')
      return flagged.filter((f) => ['out_of_stock', 'critical', 'low'].includes(f.ins.status));
    if (filter === 'slow') return flagged.filter((f) => f.ins.status === 'slow_moving');
    return flagged.filter((f) => Boolean(f.ack));
  }, [flagged, filter]);

  const handleAck = async (ackId: string) => {
    if (!workspace || !firebaseUser || !profile) return;
    try {
      await acknowledgeAlert(workspace.id, ackId, {
        uid: firebaseUser.uid,
        displayName: profile.displayName,
      });
      showToast('Alert acknowledged.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to acknowledge alert.', 'error');
    }
  };

  const handleReopen = async (ackId: string) => {
    if (!workspace) return;
    try {
      await clearAlertAck(workspace.id, ackId);
      showToast('Alert reopened.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to reopen alert.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F3F6] rounded-lg">
          {[
            { id: 'active', label: `Active (${flagged.filter((f) => !f.ack).length})` },
            { id: 'low', label: 'Shortage & Low' },
            { id: 'slow', label: 'Slow Moving' },
            { id: 'acked', label: `Acknowledged (${flagged.filter((f) => f.ack).length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id ? 'bg-white text-[#111827] shadow-sm' : 'text-[#64748B] hover:text-[#111827]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button onClick={onGoReplenish} className={secondaryBtnClass}>
          Open Replenishment Planner
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="No alerts in this view"
          description="StockSense monitors live stock balances against your reorder thresholds, safety stock, supplier lead times, and slow-moving cutoffs."
        />
      ) : (
        <div className="space-y-3">
          {visible.map(({ ins, ackId, ack }) => (
            <div
              key={ackId}
              className="bg-white border border-[#E2E6EC] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusText status={ins.status} />
                  <span className="text-[#CBD5E1]">·</span>
                  <h3 className="text-sm font-semibold text-[#111827]">{ins.product.name}</h3>
                  <span className="text-xs font-mono text-[#64748B]">{ins.product.sku}</span>
                </div>
                <ul className="space-y-0.5 text-xs text-[#4B5563]">
                  {ins.reasons.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
                <div className="text-[11px] text-[#64748B] tabular-nums pt-0.5">
                  On hand: {ins.availableQty} {ins.product.unit} · Threshold: {ins.product.reorderThreshold} · Lead time: {ins.supplierLeadTimeDays}d · Tied value: {formatCurrency(ins.stockValue, currency)}
                </div>
                {ack && (
                  <div className="text-[11px] text-[#15803D] pt-0.5">
                    Acknowledged by {ack.acknowledgedByName} · {formatDateTime(ack.acknowledgedAt)}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {ins.status !== 'slow_moving' && (
                  <button
                    onClick={onGoReplenish}
                    className="px-3.5 py-2 text-xs font-medium text-[#0F4C5C] bg-[#E6F0F2] rounded-lg hover:bg-[#d5e7ea] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Review Reorder ({ins.recommendedQty})
                  </button>
                )}
                {canManageInventory && (
                  ack ? (
                    <button onClick={() => handleReopen(ackId)} className={secondaryBtnClass}>
                      Reopen
                    </button>
                  ) : (
                    <button onClick={() => handleAck(ackId)} className={secondaryBtnClass}>
                      <Check className="w-3.5 h-3.5" />
                      Acknowledge
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
