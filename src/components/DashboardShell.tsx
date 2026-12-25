import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  Bot,
  Box,
  Building2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  RefreshCw,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import { ROLE_LABELS, type NavSection } from '../types';

interface NavGroup {
  label: string;
  items: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[];
}

interface DashboardShellProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  title: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export function DashboardShell({
  activeSection,
  onSelectSection,
  title,
  headerAction,
  children,
}: DashboardShellProps) {
  const { profile, workspace, activeRole, insights, logOut, toast } = useStockSense();
  const [mobileOpen, setMobileOpen] = useState(false);

  const alertCount = insights.filter(
    (i) => i.status === 'out_of_stock' || i.status === 'critical' || i.status === 'low'
  ).length;

  const navGroups: NavGroup[] = [
    {
      label: 'Overview',
      items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
    },
    {
      label: 'Inventory',
      items: [
        { id: 'products', label: 'Product Catalogue', icon: Box },
        { id: 'locations_stock', label: 'Stock by Location', icon: MapPin },
        { id: 'movements', label: 'Movement History', icon: ArrowLeftRight },
        { id: 'alerts', label: 'Low-Stock Alerts', icon: AlertTriangle, badge: alertCount > 0 ? alertCount : undefined },
      ],
    },
    {
      label: 'Procurement',
      items: [
        { id: 'replenishment', label: 'Replenishment', icon: RefreshCw },
        { id: 'suppliers', label: 'Suppliers', icon: Building2 },
        { id: 'purchase_orders', label: 'Purchase Orders', icon: ClipboardList },
      ],
    },
    {
      label: 'Intelligence',
      items: [
        { id: 'analytics', label: 'Analytics & Forecast', icon: BarChart3 },
        { id: 'ai_advisor', label: 'AI Advisor', icon: Bot },
      ],
    },
    {
      label: 'Administration',
      items: [
        { id: 'team', label: 'Team & Roles', icon: Users },
        { id: 'settings', label: 'Locations & Rules', icon: Settings },
      ],
    },
  ];

  const handleNav = (id: NavSection) => {
    onSelectSection(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-14 px-5 flex items-center justify-between border-b border-[#E2E6EC] shrink-0">
        <button
          onClick={() => handleNav('dashboard')}
          className="font-[Plus_Jakarta_Sans] text-[17px] font-bold tracking-tight text-[#111827] whitespace-nowrap cursor-pointer"
        >
          StockSense
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F3F6] cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main Navigation">
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 mb-1.5 text-[11px] font-medium text-[#64748B]">{group.label}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E6F0F2] text-[#0F4C5C]'
                        : 'text-[#374151] hover:bg-[#F1F3F6] hover:text-[#111827]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate whitespace-nowrap">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="font-mono text-[11px] font-semibold text-[#B45309] tabular-nums shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-[#E2E6EC] shrink-0">
        <div className="px-2.5 py-2">
          <div className="text-xs font-semibold text-[#111827] truncate">{profile?.displayName || 'User'}</div>
          <div className="text-[11px] text-[#64748B] truncate mt-0.5">
            {ROLE_LABELS[activeRole]}
          </div>
        </div>
        <button
          onClick={logOut}
          className="mt-1 w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[#4B5563] hover:bg-[#F1F3F6] hover:text-[#111827] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#111827] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 bg-white border-r border-[#E2E6EC] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/30" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] bg-white h-full border-r border-[#E2E6EC] z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#E2E6EC] px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-[#4B5563] hover:bg-[#F1F3F6] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] truncate hidden sm:inline max-w-[180px]">
                {workspace?.name || 'StockSense'}
              </span>
              <span className="text-[#CBD5E1] hidden sm:inline">/</span>
              <h1 className="font-semibold text-[#111827] truncate whitespace-nowrap">{title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">{headerAction}</div>
        </header>

        <main className="flex-1 px-4 lg:px-8 py-6 max-w-[1380px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Transient toast notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg border text-sm font-medium max-w-sm transition-opacity ${
            toast.type === 'error'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
              : 'bg-white border-[#CDD4DE] text-[#111827]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
