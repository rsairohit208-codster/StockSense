export type UserRole =
  | 'owner'
  | 'admin'
  | 'inventory_manager'
  | 'purchasing'
  | 'branch_manager'
  | 'staff';

export const ROLE_LABELS: Record<UserRole, string> = {
  owner: 'Business Owner',
  admin: 'Administrator',
  inventory_manager: 'Inventory Manager',
  purchasing: 'Purchasing Staff',
  branch_manager: 'Branch Manager',
  staff: 'Warehouse Staff',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  owner: 'Full visibility across inventory, procurement, reports, and team configuration.',
  admin: 'Manage users, roles, locations, alert thresholds, and all inventory records.',
  inventory_manager: 'Manage product catalogue, stock levels, movements, alerts, and POs.',
  purchasing: 'Manage suppliers, review replenishment suggestions, and track purchase orders.',
  branch_manager: 'Monitor location stock, log receiving, transfers, sales, and adjustments.',
  staff: 'Record incoming stock, sales, transfers, returns, damaged items, and PO receipts.',
};

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD' | 'AUD';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  workspaceId: string;
  role: UserRole;
  assignedLocationId?: string;
  createdAt: any;
  updatedAt: any;
}

export interface Workspace {
  id: string;
  name: string;
  ownerId: string;
  currency: CurrencyCode;
  defaultTargetCoverDays: number;
  defaultBufferDays: number;
  slowMoverDays: number;
  createdAt: any;
  updatedAt: any;
}

export interface WorkspaceMember {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  assignedLocationId?: string;
  active: boolean;
  createdAt: any;
  updatedAt: any;
}

export type LocationType = 'warehouse' | 'branch' | 'outlet' | 'storage';

export interface Location {
  id: string;
  workspaceId: string;
  name: string;
  code: string;
  type: LocationType;
  address?: string;
  managerName?: string;
  active: boolean;
  createdAt: any;
  updatedAt: any;
}

export interface Supplier {
  id: string;
  workspaceId: string;
  name: string;
  code: string;
  contactName?: string;
  email?: string;
  phone?: string;
  address?: string;
  leadTimeDays: number;
  paymentTerms?: string;
  onTimeRate?: number;
  notes?: string;
  active: boolean;
  createdAt: any;
  updatedAt: any;
}

export interface Product {
  id: string;
  workspaceId: string;
  sku: string;
  name: string;
  category: string;
  variant?: string;
  description?: string;
  unit: string;
  unitCost: number;
  sellingPrice: number;
  defaultSupplierId?: string;
  defaultSupplierName?: string;
  reorderThreshold: number;
  reorderQty: number;
  safetyStock: number;
  targetCoverDays?: number;
  active: boolean;
  createdAt: any;
  updatedAt: any;
}

export interface StockLevel {
  id: string; // `${locationId}__${productId}`
  workspaceId: string;
  productId: string;
  productName: string;
  sku: string;
  locationId: string;
  locationName: string;
  quantity: number;
  reservedQty: number;
  minThreshold: number;
  lastMovedAt?: any;
  updatedAt: any;
}

export type MovementType =
  | 'receive'
  | 'sale'
  | 'transfer'
  | 'return'
  | 'damaged'
  | 'adjustment';

export interface StockMovement {
  id: string;
  workspaceId: string;
  productId: string;
  productName: string;
  sku: string;
  locationId: string;
  locationName: string;
  toLocationId?: string;
  toLocationName?: string;
  type: MovementType;
  quantity: number;
  previousQty: number;
  newQty: number;
  reference?: string;
  reason?: string;
  performedByUid: string;
  performedByName: string;
  movementDate: any;
  createdAt: any;
}

export type POStatus =
  | 'draft'
  | 'ordered'
  | 'in_transit'
  | 'partial'
  | 'received'
  | 'cancelled';

export interface PurchaseOrderItem {
  productId: string;
  sku: string;
  productName: string;
  orderedQty: number;
  receivedQty: number;
  unitCost: number;
}

export interface PurchaseOrder {
  id: string;
  workspaceId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  locationId: string;
  locationName: string;
  status: POStatus;
  items: PurchaseOrderItem[];
  totalAmount: number;
  expectedDate?: string;
  notes?: string;
  rationale?: string;
  createdByUid: string;
  createdByName: string;
  createdAt: any;
  updatedAt: any;
}

export interface AlertAck {
  id: string;
  workspaceId: string;
  note?: string;
  acknowledgedByUid: string;
  acknowledgedByName: string;
  acknowledgedAt: any;
}

export interface AIHighlight {
  title: string;
  severity: 'info' | 'warning' | 'critical';
  detail: string;
}

export interface AIRecommendation {
  sku: string;
  action: string;
  reason: string;
  priority: 'high' | 'medium' | 'low';
}

export interface AIReport {
  id: string;
  workspaceId: string;
  executiveSummary: string;
  highlights: AIHighlight[];
  recommendations: AIRecommendation[];
  caveats?: string;
  generatedByUid: string;
  generatedByName: string;
  createdAt: any;
}

export type NavSection =
  | 'dashboard'
  | 'products'
  | 'locations_stock'
  | 'movements'
  | 'alerts'
  | 'replenishment'
  | 'suppliers'
  | 'purchase_orders'
  | 'analytics'
  | 'ai_advisor'
  | 'team'
  | 'settings';

export interface ComputedProductInsight {
  product: Product;
  totalQty: number;
  totalReserved: number;
  availableQty: number;
  incomingPOQty: number;
  stockValue: number;
  byLocation: { locationId: string; locationName: string; quantity: number; minThreshold: number }[];
  unitsSold30d: number;
  unitsSold7d: number;
  avgDailyDemand: number;
  daysOfCover: number | null;
  daysSinceLastMove: number;
  supplierLeadTimeDays: number;
  status: 'out_of_stock' | 'critical' | 'low' | 'healthy' | 'slow_moving';
  reasons: string[];
  recommendedQty: number;
  projectedOrderCost: number;
}
