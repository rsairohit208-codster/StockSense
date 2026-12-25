import React from 'react';
import { ArrowRight, CheckCircle2, Layers, ShieldCheck, TrendingUp } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';

export function AuthGate() {
  const { signIn, authError } = useStockSense();

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#111827] flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="h-16 border-b border-[#E2E6EC] bg-white px-6 lg:px-10 flex items-center justify-between gap-8">
        <span className="font-[Plus_Jakarta_Sans] text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0">
          StockSense
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4B5563]">
          <a href="#capabilities" className="hover:text-[#111827] transition-colors whitespace-nowrap shrink-0">
            Capabilities
          </a>
          <a href="#lifecycle" className="hover:text-[#111827] transition-colors whitespace-nowrap shrink-0">
            Lifecycle
          </a>
          <a href="#roles" className="hover:text-[#111827] transition-colors whitespace-nowrap shrink-0">
            Roles
          </a>
        </nav>
        <button
          onClick={signIn}
          className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-lg hover:bg-[#0A3642] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Sign in with Google
        </button>
      </header>

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 lg:px-10 py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-medium text-[#0F4C5C] mb-3 tracking-wide">
              Inventory &amp; Supply Chain Operations
            </p>
            <h1 className="text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-bold tracking-tight text-[#111827] mb-5">
              Know what is available, what is moving, and what needs replenishing.
            </h1>
            <p className="text-base text-[#4B5563] leading-relaxed max-w-xl mb-8">
              StockSense brings your product catalogue, multi-location stock levels, movement history,
              supplier lead times, purchase orders, and AI-assisted replenishment insights into one
              dependable workspace.
            </p>

            {authError && (
              <div className="mb-5 p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#B91C1C]">
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4">
              <button
                onClick={signIn}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-[#0F4C5C] rounded-lg hover:bg-[#0A3642] transition-colors cursor-pointer"
              >
                Open Your Workspace
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#64748B]">
                Secured with Google sign-in · Sample business data available inside
              </span>
            </div>
          </div>

          {/* Crisp domain-native visual preview card (zero fake telemetry / zero slop) */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E2E6EC] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#111827]">Replenishment Review Example</span>
                <span className="text-[11px] font-mono text-[#B45309]">Low Stock</span>
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#111827]">Insulated Travel Mug</h3>
                    <span className="text-xs font-mono text-[#64748B] tabular-nums">HL-MUG-BLK</span>
                  </div>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Matte Black 16oz · Meridian Homeware Supply · 10-day lead time
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-4 py-3 border-y border-[#E2E6EC] tabular-nums">
                  <div>
                    <div className="text-[11px] text-[#64748B]">On Hand</div>
                    <div className="text-base font-mono font-semibold text-[#B45309]">27 pcs</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748B]">Threshold</div>
                    <div className="text-base font-mono font-semibold text-[#111827]">45 pcs</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748B]">Est. Cover</div>
                    <div className="text-base font-mono font-semibold text-[#B91C1C]">7.2 days</div>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs text-[#374151]">
                  <div className="flex items-center justify-between">
                    <span>Central Warehouse</span>
                    <span className="font-mono tabular-nums">14 pcs</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Downtown Branch</span>
                    <span className="font-mono tabular-nums">8 pcs</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Westside Outlet</span>
                    <span className="font-mono tabular-nums">5 pcs</span>
                  </div>
                </div>

                <div className="pt-2 text-xs text-[#4B5563] leading-relaxed">
                  Flagged because estimated cover (7.2 days) is shorter than supplier lead time (10 days).
                  Managers can adjust target cover and buffer days before creating a purchase order.
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Capabilities row */}
        <section id="capabilities" className="mt-20 pt-12 border-t border-[#E2E6EC] grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <Layers className="w-5 h-5 text-[#0F4C5C] mb-3" />
            <h2 className="text-base font-semibold text-[#111827] mb-1.5">Connected Stock Record</h2>
            <p className="text-sm text-[#4B5563] leading-relaxed">
              Track receiving, sales, branch transfers, customer returns, damaged goods, and manual
              adjustments in an append-only ledger synced across every location.
            </p>
          </div>
          <div>
            <TrendingUp className="w-5 h-5 text-[#0F4C5C] mb-3" />
            <h2 className="text-base font-semibold text-[#111827] mb-1.5">Explainable Replenishment</h2>
            <p className="text-sm text-[#4B5563] leading-relaxed">
              Every reorder alert shows why it was flagged using real sales velocity, branch stock,
              and supplier lead time. Adjust assumptions before approving any purchase order.
            </p>
          </div>
          <div>
            <ShieldCheck className="w-5 h-5 text-[#0F4C5C] mb-3" />
            <h2 className="text-base font-semibold text-[#111827] mb-1.5">Role-Based Control</h2>
            <p className="text-sm text-[#4B5563] leading-relaxed">
              Structured access for business owners, administrators, inventory managers, purchasing
              staff, branch managers, and warehouse teams.
            </p>
          </div>
        </section>

        {/* Lifecycle row */}
        <section id="lifecycle" className="mt-16 pt-12 border-t border-[#E2E6EC]">
          <h2 className="text-lg font-semibold text-[#111827] mb-6">End-to-end inventory lifecycle</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
            {[
              ['01. Monitor & Flag', 'Configure minimum stock thresholds, safety stock, and slow-moving cutoffs.'],
              ['02. Review & Adjust', 'Inspect branch-level quantities, supplier lead time, and sales trends.'],
              ['03. Procure & Track', 'Issue purchase orders and track status from draft through transit.'],
              ['04. Receive & Reconcile', 'Confirm incoming deliveries and automatically update on-hand balances.'],
            ].map(([title, desc]) => (
              <div key={title} className="pb-4 border-b border-[#E2E6EC]">
                <div className="font-semibold text-[#111827] mb-1">{title}</div>
                <p className="text-xs text-[#64748B] leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Roles note */}
        <section id="roles" className="mt-16 pt-12 border-t border-[#E2E6EC] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <h2 className="text-base font-semibold text-[#111827] mb-1.5">Responsible, transparent intelligence</h2>
            <p className="text-sm text-[#4B5563] leading-relaxed">
              Demand forecasts and AI advisory summaries depend on historical data quality and can be
              affected by seasonality or unusual events. Human managers retain full control over
              every purchasing and stock adjustment decision.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-[#15803D] shrink-0">
            <CheckCircle2 className="w-4 h-4" />
            <span>Human-approved procurement</span>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E6EC] bg-white px-6 lg:px-10 py-5 text-xs text-[#64748B] flex flex-wrap items-center justify-between gap-4">
        <span>StockSense — Intelligent Inventory &amp; Supply Chain Management</span>
        <span>Multi-location stock · Suppliers · Purchase Orders · AI Advisory</span>
      </footer>
    </div>
  );
}
