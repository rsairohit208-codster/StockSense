import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StockSenseProvider, useStockSense } from './context/StockSenseContext';
import { AuthGate } from './components/AuthGate';
import { DashboardShell } from './components/DashboardShell';
import { MovementModal } from './components/MovementModal';
import { primaryBtnClass } from './components/ui';
import type { MovementType, NavSection, Product } from './types';

import { DashboardView } from './views/DashboardView';
import { ProductsView } from './views/ProductsView';
import { LocationStockView } from './views/LocationStockView';
import { MovementsView } from './views/MovementsView';
import { AlertsView } from './views/AlertsView';
import { ReplenishmentView } from './views/ReplenishmentView';
import { SuppliersView } from './views/SuppliersView';
import { PurchaseOrdersView } from './views/PurchaseOrdersView';
import { AnalyticsView } from './views/AnalyticsView';
import { AIAdvisorView } from './views/AIAdvisorView';
import { TeamView } from './views/TeamView';
import { SettingsView } from './views/SettingsView';

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Overview',
  products: 'Product Catalogue',
  locations_stock: 'Stock by Location',
  movements: 'Movement History',
  alerts: 'Low-Stock Alerts',
  replenishment: 'Replenishment Planner',
  suppliers: 'Suppliers',
  purchase_orders: 'Purchase Orders',
  analytics: 'Analytics & Forecast',
  ai_advisor: 'AI Advisor',
  team: 'Team & Roles',
  settings: 'Locations & Rules',
};

function StockSenseApp() {
  const { authReady, firebaseUser, canManageInventory, products, locations } = useStockSense();
  const [section, setSection] = useState<NavSection>('dashboard');
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [movementProduct, setMovementProduct] = useState<Product | null>(null);
  const [movementType, setMovementType] = useState<MovementType>('receive');

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center">
        <div className="text-sm font-medium text-[#64748B]">Loading StockSense...</div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthGate />;
  }

  const openMovement = (prod?: Product | null, type: MovementType = 'receive') => {
    setMovementProduct(prod || null);
    setMovementType(type);
    setMovementModalOpen(true);
  };

  const showQuickMove =
    canManageInventory &&
    products.length > 0 &&
    locations.length > 0 &&
    ['dashboard', 'products', 'locations_stock', 'movements'].includes(section);

  return (
    <>
      <DashboardShell
        activeSection={section}
        onSelectSection={setSection}
        title={SECTION_TITLES[section]}
        headerAction={
          showQuickMove ? (
            <button onClick={() => openMovement(null, 'receive')} className={primaryBtnClass}>
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Record Movement</span>
              <span className="sm:hidden">Move</span>
            </button>
          ) : undefined
        }
      >
        {section === 'dashboard' && (
          <DashboardView
            onNavigate={setSection}
            onOpenNewMovement={() => openMovement(null, 'receive')}
          />
        )}
        {section === 'products' && (
          <ProductsView onRecordMovementFor={(p) => openMovement(p, 'receive')} />
        )}
        {section === 'locations_stock' && (
          <LocationStockView
            onOpenTransfer={(p) => openMovement(p || null, 'transfer')}
            onNavigateSettings={() => setSection('settings')}
          />
        )}
        {section === 'movements' && (
          <MovementsView onOpenNewMovement={() => openMovement(null, 'receive')} />
        )}
        {section === 'alerts' && <AlertsView onGoReplenish={() => setSection('replenishment')} />}
        {section === 'replenishment' && (
          <ReplenishmentView onPOCreated={() => setSection('purchase_orders')} />
        )}
        {section === 'suppliers' && <SuppliersView />}
        {section === 'purchase_orders' && <PurchaseOrdersView />}
        {section === 'analytics' && <AnalyticsView />}
        {section === 'ai_advisor' && <AIAdvisorView />}
        {section === 'team' && <TeamView />}
        {section === 'settings' && <SettingsView />}
      </DashboardShell>

      <MovementModal
        open={movementModalOpen}
        onClose={() => setMovementModalOpen(false)}
        defaultProduct={movementProduct}
        defaultType={movementType}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StockSenseProvider>
        <StockSenseApp />
      </StockSenseProvider>
    </ErrorBoundary>
  );
}
