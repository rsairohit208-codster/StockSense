import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function Modal({ open, title, subtitle, onClose, children, maxWidthClass = 'max-w-xl' }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`w-full ${maxWidthClass} bg-white border border-[#E2E6EC] rounded-xl my-auto max-h-[90vh] flex flex-col`}>
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E2E6EC] shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#111827] leading-snug">{title}</h2>
            {subtitle && <p className="text-xs text-[#64748B] mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-[#F1F3F6] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-[#374151] mb-1.5">
        {label}
        {required && <span className="text-[#B91C1C] ml-0.5">*</span>}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-[#64748B] mt-1">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'w-full h-9 px-3 text-sm bg-white border border-[#CDD4DE] rounded-lg text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#0F4C5C] focus:ring-2 focus:ring-[#0F4C5C]/15 transition-colors';

export const selectClass =
  'w-full h-9 px-3 text-sm bg-white border border-[#CDD4DE] rounded-lg text-[#111827] focus:outline-none focus:border-[#0F4C5C] focus:ring-2 focus:ring-[#0F4C5C]/15 transition-colors';

export const textareaClass =
  'w-full px-3 py-2 text-sm bg-white border border-[#CDD4DE] rounded-lg text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#0F4C5C] focus:ring-2 focus:ring-[#0F4C5C]/15 transition-colors resize-none';

export const primaryBtnClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-lg hover:bg-[#0A3642] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer';

export const secondaryBtnClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-[#374151] bg-white border border-[#CDD4DE] rounded-lg hover:bg-[#F1F3F6] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer';

export const dangerBtnClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-[#B91C1C] bg-white border border-[#FCA5A5] rounded-lg hover:bg-[#FEF2F2] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer';

export function StatusText({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string }> = {
    out_of_stock: { label: 'Out of Stock', color: 'text-[#B91C1C]' },
    critical: { label: 'Critical', color: 'text-[#B91C1C]' },
    low: { label: 'Low Stock', color: 'text-[#B45309]' },
    slow_moving: { label: 'Slow Moving', color: 'text-[#B45309]' },
    healthy: { label: 'Healthy', color: 'text-[#15803D]' },
    draft: { label: 'Draft', color: 'text-[#64748B]' },
    ordered: { label: 'Ordered', color: 'text-[#0F4C5C]' },
    in_transit: { label: 'In Transit', color: 'text-[#B45309]' },
    partial: { label: 'Partially Received', color: 'text-[#B45309]' },
    received: { label: 'Received', color: 'text-[#15803D]' },
    cancelled: { label: 'Cancelled', color: 'text-[#64748B]' },
    receive: { label: 'Received', color: 'text-[#15803D]' },
    sale: { label: 'Sale', color: 'text-[#111827]' },
    transfer: { label: 'Transfer', color: 'text-[#0F4C5C]' },
    return: { label: 'Return', color: 'text-[#15803D]' },
    damaged: { label: 'Damaged', color: 'text-[#B91C1C]' },
    adjustment: { label: 'Adjustment', color: 'text-[#B45309]' },
  };
  const cfg = map[status] || { label: status, color: 'text-[#374151]' };
  return <span className={`text-xs font-medium whitespace-nowrap ${cfg.color}`}>{cfg.label}</span>;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-[#E2E6EC] rounded-xl px-6 py-12 text-center">
      <h3 className="text-base font-semibold text-[#111827] mb-1.5">{title}</h3>
      <p className="text-sm text-[#64748B] max-w-md mx-auto mb-5 leading-relaxed">{description}</p>
      {action && <div className="flex items-center justify-center gap-3">{action}</div>}
    </div>
  );
}
