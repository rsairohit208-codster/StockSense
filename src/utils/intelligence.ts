import type {
  ComputedProductInsight,
  Location,
  Product,
  PurchaseOrder,
  StockLevel,
  StockMovement,
  Supplier,
  Workspace,
} from '../types';
import { toDate } from './format';

export interface ReplenishmentAssumptions {
  targetCoverDays: number;
  leadTimeBufferDays: number;
  demandMultiplier: number;
  slowMoverDays: number;
}

export function computeProductInsights(
  products: Product[],
  stockLevels: StockLevel[],
  movements: StockMovement[],
  suppliers: Supplier[],
  locations: Location[],
  purchaseOrders: PurchaseOrder[],
  assumptions: ReplenishmentAssumptions
): ComputedProductInsight[] {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const supplierById = new Map<string, Supplier>();
  suppliers.forEach((s) => supplierById.set(s.id, s));

  const stockByProduct = new Map<string, StockLevel[]>();
  stockLevels.forEach((sl) => {
    const arr = stockByProduct.get(sl.productId) || [];
    arr.push(sl);
    stockByProduct.set(sl.productId, arr);
  });

  // Incoming quantities from open POs
  const incomingByProduct = new Map<string, number>();
  purchaseOrders.forEach((po) => {
    if (po.status === 'ordered' || po.status === 'in_transit' || po.status === 'partial') {
      po.items.forEach((item) => {
        const remaining = Math.max(0, item.orderedQty - (item.receivedQty || 0));
        incomingByProduct.set(item.productId, (incomingByProduct.get(item.productId) || 0) + remaining);
      });
    }
  });

  const sold30ByProduct = new Map<string, number>();
  const sold7ByProduct = new Map<string, number>();
  const lastMoveByProduct = new Map<string, number>();

  movements.forEach((m) => {
    const dt = toDate(m.movementDate) || toDate(m.createdAt);
    const ts = dt ? dt.getTime() : 0;
    if (ts > (lastMoveByProduct.get(m.productId) || 0)) {
      lastMoveByProduct.set(m.productId, ts);
    }
    if (m.type === 'sale' && ts > 0) {
      const ageDays = (now - ts) / dayMs;
      if (ageDays <= 30) {
        sold30ByProduct.set(m.productId, (sold30ByProduct.get(m.productId) || 0) + m.quantity);
      }
      if (ageDays <= 7) {
        sold7ByProduct.set(m.productId, (sold7ByProduct.get(m.productId) || 0) + m.quantity);
      }
    }
  });

  return products.map((product) => {
    const pStocks = stockByProduct.get(product.id) || [];
    const totalQty = pStocks.reduce((sum, sl) => sum + sl.quantity, 0);
    const totalReserved = pStocks.reduce((sum, sl) => sum + sl.reservedQty, 0);
    const availableQty = Math.max(0, totalQty - totalReserved);
    const incomingPOQty = incomingByProduct.get(product.id) || 0;
    const stockValue = totalQty * product.unitCost;

    const byLocation = locations
      .filter((loc) => loc.active)
      .map((loc) => {
        const match = pStocks.find((s) => s.locationId === loc.id);
        return {
          locationId: loc.id,
          locationName: loc.name,
          quantity: match ? match.quantity : 0,
          minThreshold: match ? match.minThreshold : 0,
        };
      });

    const unitsSold30d = sold30ByProduct.get(product.id) || 0;
    const unitsSold7d = sold7ByProduct.get(product.id) || 0;
    const baseDailyDemand = unitsSold30d / 30;
    const avgDailyDemand = Math.max(0, baseDailyDemand * assumptions.demandMultiplier);
    const daysOfCover = avgDailyDemand > 0 ? Math.round((availableQty / avgDailyDemand) * 10) / 10 : null;

    const lastMoveTs = lastMoveByProduct.get(product.id) || toDate(product.createdAt)?.getTime() || now;
    const daysSinceLastMove = Math.max(0, Math.floor((now - lastMoveTs) / dayMs));

    const supplier = product.defaultSupplierId ? supplierById.get(product.defaultSupplierId) : undefined;
    const supplierLeadTimeDays = supplier ? supplier.leadTimeDays : 7;

    const coverDays = product.targetCoverDays || assumptions.targetCoverDays;
    const effectiveLeadTime = supplierLeadTimeDays + assumptions.leadTimeBufferDays;

    const reasons: string[] = [];
    let status: ComputedProductInsight['status'] = 'healthy';

    if (availableQty <= 0) {
      status = 'out_of_stock';
      reasons.push('Available stock is depleted across active locations.');
    } else if (availableQty <= product.safetyStock) {
      status = 'critical';
      reasons.push(`Stock (${availableQty} ${product.unit}) is at or below safety stock (${product.safetyStock}).`);
    } else if (availableQty <= product.reorderThreshold) {
      status = 'low';
      reasons.push(`Available stock (${availableQty}) dropped below reorder threshold (${product.reorderThreshold}).`);
    }

    if (daysOfCover !== null && daysOfCover <= effectiveLeadTime && availableQty > 0) {
      if (status === 'healthy') status = 'low';
      reasons.push(
        `Estimated cover (${daysOfCover} days) is within supplier lead time + buffer (${effectiveLeadTime} days).`
      );
    }

    if (
      status === 'healthy' &&
      totalQty > 0 &&
      unitsSold30d === 0 &&
      daysSinceLastMove >= assumptions.slowMoverDays
    ) {
      status = 'slow_moving';
      reasons.push(`No sales recorded in ${daysSinceLastMove} days (${totalQty} ${product.unit} tying up capital).`);
    }

    if (incomingPOQty > 0) {
      reasons.push(`${incomingPOQty} ${product.unit} already on open purchase order(s).`);
    }

    if (reasons.length === 0) {
      reasons.push('Stock level is healthy relative to configured thresholds and recent movement.');
    }

    // Explainable replenishment formula
    let recommendedQty = 0;
    const projectedNeed = Math.ceil(avgDailyDemand * (coverDays + effectiveLeadTime) + product.safetyStock);
    const shortfallFromThreshold = Math.max(0, product.reorderThreshold + product.reorderQty - (availableQty + incomingPOQty));
    const shortfallFromDemand = Math.max(0, projectedNeed - (availableQty + incomingPOQty));

    if (avgDailyDemand > 0) {
      recommendedQty = Math.max(shortfallFromDemand, status === 'out_of_stock' || status === 'critical' ? product.reorderQty : 0);
    } else if (status === 'out_of_stock' || status === 'critical' || status === 'low') {
      recommendedQty = Math.max(product.reorderQty, shortfallFromThreshold);
    }

    // Round up cleanly to nearest 5 if >= 20
    if (recommendedQty >= 20) {
      recommendedQty = Math.ceil(recommendedQty / 5) * 5;
    }

    const projectedOrderCost = recommendedQty * product.unitCost;

    return {
      product,
      totalQty,
      totalReserved,
      availableQty,
      incomingPOQty,
      stockValue,
      byLocation,
      unitsSold30d,
      unitsSold7d,
      avgDailyDemand: Math.round(avgDailyDemand * 100) / 100,
      daysOfCover,
      daysSinceLastMove,
      supplierLeadTimeDays,
      status,
      reasons,
      recommendedQty,
      projectedOrderCost,
    };
  });
}

export function buildMovementTrend(movements: StockMovement[], days = 14) {
  const now = new Date();
  const buckets = new Map<string, { date: string; inbound: number; outbound: number; adjustments: number }>();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d);
    buckets.set(key, { date: label, inbound: 0, outbound: 0, adjustments: 0 });
  }

  movements.forEach((m) => {
    const dt = toDate(m.movementDate) || toDate(m.createdAt);
    if (!dt) return;
    const key = dt.toISOString().slice(0, 10);
    const bucket = buckets.get(key);
    if (!bucket) return;
    if (m.type === 'receive' || m.type === 'return') {
      bucket.inbound += m.quantity;
    } else if (m.type === 'sale') {
      bucket.outbound += m.quantity;
    } else if (m.type === 'damaged' || m.type === 'adjustment') {
      bucket.adjustments += m.quantity;
    }
  });

  return Array.from(buckets.values());
}

export function buildDemandForecast(movements: StockMovement[], historyDays = 14, forecastDays = 7) {
  const trend = buildMovementTrend(movements, historyDays);
  const recentSales = trend.map((t) => t.outbound);
  const avg = recentSales.length > 0 ? recentSales.reduce((a, b) => a + b, 0) / recentSales.length : 0;

  // Simple linear slope over recent sales for a transparent trend projection
  let slope = 0;
  if (recentSales.length >= 4) {
    const n = recentSales.length;
    const xMean = (n - 1) / 2;
    const yMean = avg;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      num += (i - xMean) * (recentSales[i] - yMean);
      den += (i - xMean) * (i - xMean);
    }
    slope = den > 0 ? num / den : 0;
  }

  const series: { label: string; actual: number | null; forecast: number | null }[] = trend.map((t) => ({
    label: t.date,
    actual: t.outbound,
    forecast: null,
  }));

  if (series.length > 0) {
    series[series.length - 1].forecast = series[series.length - 1].actual;
  }

  const now = new Date();
  for (let i = 1; i <= forecastDays; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const label = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d);
    const projected = Math.max(0, Math.round(avg + slope * i));
    series.push({ label, actual: null, forecast: projected });
  }

  return series;
}

export function buildAISnapshotPayload(
  workspace: Workspace | null,
  insights: ComputedProductInsight[],
  locations: Location[],
  suppliers: Supplier[],
  purchaseOrders: PurchaseOrder[],
  movements: StockMovement[]
) {
  const totalUnits = insights.reduce((s, i) => s + i.totalQty, 0);
  const totalValue = insights.reduce((s, i) => s + i.stockValue, 0);

  const lowStockItems = insights
    .filter((i) => i.status === 'out_of_stock' || i.status === 'critical' || i.status === 'low')
    .sort((a, b) => a.availableQty - b.availableQty)
    .slice(0, 20)
    .map((i) => ({
      sku: i.product.sku,
      name: i.product.name,
      totalQty: i.availableQty,
      reorderThreshold: i.product.reorderThreshold,
      avgDailyDemand: i.avgDailyDemand,
      daysOfCover: i.daysOfCover,
      supplierName: i.product.defaultSupplierName || 'Unassigned',
      leadTimeDays: i.supplierLeadTimeDays,
      suggestedQty: i.recommendedQty,
    }));

  const slowMovingItems = insights
    .filter((i) => i.status === 'slow_moving')
    .sort((a, b) => b.stockValue - a.stockValue)
    .slice(0, 15)
    .map((i) => ({
      sku: i.product.sku,
      name: i.product.name,
      totalQty: i.totalQty,
      valueTiedUp: Math.round(i.stockValue * 100) / 100,
      daysSinceLastMove: i.daysSinceLastMove,
    }));

  const fastMovingItems = [...insights]
    .filter((i) => i.unitsSold30d > 0)
    .sort((a, b) => b.unitsSold30d - a.unitsSold30d)
    .slice(0, 10)
    .map((i) => ({
      sku: i.product.sku,
      name: i.product.name,
      unitsSold30d: i.unitsSold30d,
      totalQty: i.availableQty,
      daysOfCover: i.daysOfCover,
    }));

  const openPurchaseOrders = purchaseOrders
    .filter((po) => po.status !== 'received' && po.status !== 'cancelled')
    .slice(0, 15)
    .map((po) => ({
      poNumber: po.poNumber,
      supplierName: po.supplierName,
      status: po.status,
      totalAmount: po.totalAmount,
      expectedDate: po.expectedDate || '',
    }));

  const recentAnomalies = movements
    .filter((m) => m.type === 'damaged' || m.type === 'adjustment' || m.type === 'return')
    .slice(0, 15)
    .map((m) => ({
      type: m.type,
      sku: m.sku,
      productName: m.productName,
      quantity: m.quantity,
      locationName: m.locationName,
      reason: m.reason || '',
    }));

  return {
    workspaceName: workspace?.name || 'StockSense Workspace',
    currency: workspace?.currency || 'USD',
    totalSkus: insights.length,
    totalUnits,
    totalValue: Math.round(totalValue * 100) / 100,
    locationCount: locations.filter((l) => l.active).length,
    supplierCount: suppliers.filter((s) => s.active).length,
    lowStockItems,
    slowMovingItems,
    fastMovingItems,
    openPurchaseOrders,
    recentAnomalies,
  };
}
