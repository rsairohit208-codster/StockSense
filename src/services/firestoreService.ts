import {
  doc,
  serverTimestamp,
  Timestamp,
  writeBatch,
  collection,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  runTransaction,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  Location,
  MovementType,
  POStatus,
  Product,
  PurchaseOrder,
  PurchaseOrderItem,
  Supplier,
  UserProfile,
  UserRole,
  Workspace,
} from '../types';
import { makeId } from '../utils/format';

export function wsCol(workspaceId: string, sub: string) {
  return collection(db, 'workspaces', workspaceId, sub);
}

export async function bootstrapUserWorkspace(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}): Promise<UserProfile> {
  const userPath = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const workspaceId = `ws_${user.uid.slice(0, 18)}`;
    const now = serverTimestamp();
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Workspace Owner').slice(0, 120);
    const email = (user.email || 'owner@stocksense.app').slice(0, 200);

    const workspaceData: Workspace = {
      id: workspaceId,
      name: 'Harborline Supply Co.',
      ownerId: user.uid,
      currency: 'USD',
      defaultTargetCoverDays: 21,
      defaultBufferDays: 3,
      slowMoverDays: 28,
      createdAt: now,
      updatedAt: now,
    };

    const profileData: UserProfile = {
      uid: user.uid,
      displayName,
      email,
      ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 500) } : {}),
      workspaceId,
      role: 'owner',
      createdAt: now,
      updatedAt: now,
    };

    const memberData = {
      uid: user.uid,
      displayName,
      email,
      role: 'owner' as UserRole,
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', workspaceId), workspaceData);
    batch.set(userRef, profileData);
    batch.set(doc(db, 'workspaces', workspaceId, 'members', user.uid), memberData);
    await batch.commit();

    return {
      ...profileData,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateWorkspaceSettings(
  workspaceId: string,
  updates: Pick<Workspace, 'name' | 'currency' | 'defaultTargetCoverDays' | 'defaultBufferDays' | 'slowMoverDays'>
) {
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      name: updates.name.trim().slice(0, 120),
      currency: updates.currency,
      defaultTargetCoverDays: Math.max(1, Math.min(365, Math.round(updates.defaultTargetCoverDays))),
      defaultBufferDays: Math.max(0, Math.min(90, Math.round(updates.defaultBufferDays))),
      slowMoverDays: Math.max(7, Math.min(365, Math.round(updates.slowMoverDays))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveLocation(
  workspaceId: string,
  input: Omit<Location, 'id' | 'workspaceId' | 'createdAt' | 'updatedAt'> & { id?: string }
) {
  const id = input.id || makeId('loc');
  const path = `workspaces/${workspaceId}/locations/${id}`;
  try {
    const ref = doc(db, 'workspaces', workspaceId, 'locations', id);
    const payload = {
      name: input.name.trim().slice(0, 120),
      code: input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24) || 'LOC',
      type: input.type,
      address: (input.address || '').trim().slice(0, 240),
      managerName: (input.managerName || '').trim().slice(0, 120),
      active: Boolean(input.active),
      updatedAt: serverTimestamp(),
    };
    if (input.id) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { id, workspaceId, ...payload, createdAt: serverTimestamp() });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteLocation(workspaceId: string, locationId: string) {
  const path = `workspaces/${workspaceId}/locations/${locationId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'locations', locationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveSupplier(
  workspaceId: string,
  input: Omit<Supplier, 'id' | 'workspaceId' | 'createdAt' | 'updatedAt'> & { id?: string }
) {
  const id = input.id || makeId('sup');
  const path = `workspaces/${workspaceId}/suppliers/${id}`;
  try {
    const ref = doc(db, 'workspaces', workspaceId, 'suppliers', id);
    const payload = {
      name: input.name.trim().slice(0, 140),
      code: input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24) || 'SUP',
      contactName: (input.contactName || '').trim().slice(0, 120),
      email: (input.email || '').trim().slice(0, 200),
      phone: (input.phone || '').trim().slice(0, 40),
      address: (input.address || '').trim().slice(0, 240),
      leadTimeDays: Math.max(0, Math.min(365, Math.round(Number(input.leadTimeDays) || 0))),
      paymentTerms: (input.paymentTerms || '').trim().slice(0, 80),
      onTimeRate: Math.max(0, Math.min(100, Number(input.onTimeRate ?? 92))),
      notes: (input.notes || '').trim().slice(0, 1000),
      active: Boolean(input.active),
      updatedAt: serverTimestamp(),
    };
    if (input.id) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { id, workspaceId, ...payload, createdAt: serverTimestamp() });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSupplier(workspaceId: string, supplierId: string) {
  const path = `workspaces/${workspaceId}/suppliers/${supplierId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'suppliers', supplierId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveProduct(
  workspaceId: string,
  input: Omit<Product, 'id' | 'workspaceId' | 'createdAt' | 'updatedAt'> & { id?: string }
) {
  const id = input.id || makeId('prd');
  const path = `workspaces/${workspaceId}/products/${id}`;
  try {
    const ref = doc(db, 'workspaces', workspaceId, 'products', id);
    const payload = {
      sku: input.sku.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40) || `SKU-${Date.now()}`,
      name: input.name.trim().slice(0, 160),
      category: input.category.trim().slice(0, 80) || 'General',
      variant: (input.variant || '').trim().slice(0, 80),
      description: (input.description || '').trim().slice(0, 600),
      unit: input.unit.trim().slice(0, 24) || 'pcs',
      unitCost: Math.max(0, Number(input.unitCost) || 0),
      sellingPrice: Math.max(0, Number(input.sellingPrice) || 0),
      defaultSupplierId: input.defaultSupplierId || '',
      defaultSupplierName: (input.defaultSupplierName || '').slice(0, 140),
      reorderThreshold: Math.max(0, Math.round(Number(input.reorderThreshold) || 0)),
      reorderQty: Math.max(0, Math.round(Number(input.reorderQty) || 0)),
      safetyStock: Math.max(0, Math.round(Number(input.safetyStock) || 0)),
      targetCoverDays: Math.max(1, Math.min(365, Math.round(Number(input.targetCoverDays) || 21))),
      active: Boolean(input.active),
      updatedAt: serverTimestamp(),
    };
    if (input.id) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, { id, workspaceId, ...payload, createdAt: serverTimestamp() });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProduct(workspaceId: string, productId: string) {
  const path = `workspaces/${workspaceId}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordStockMovement(params: {
  workspaceId: string;
  product: Product;
  location: Location;
  toLocation?: Location;
  type: MovementType;
  quantity: number;
  reference?: string;
  reason?: string;
  adjustmentDirection?: 'in' | 'out';
  actor: { uid: string; displayName: string };
}) {
  const { workspaceId, product, location, toLocation, type, quantity, reference, reason, actor, adjustmentDirection } =
    params;
  const qty = Math.max(1, Math.round(quantity));
  const stockId = `${location.id}__${product.id}`;
  const path = `workspaces/${workspaceId}/stockLevels/${stockId}`;

  try {
    await runTransaction(db, async (tx) => {
      const fromRef = doc(db, 'workspaces', workspaceId, 'stockLevels', stockId);
      const fromSnap = await tx.get(fromRef);
      const prevQty = fromSnap.exists() ? (fromSnap.data().quantity as number) : 0;
      const reservedQty = fromSnap.exists() ? (fromSnap.data().reservedQty as number) : 0;

      let delta = 0;
      if (type === 'receive' || type === 'return') delta = qty;
      else if (type === 'sale' || type === 'damaged' || type === 'transfer') delta = -qty;
      else if (type === 'adjustment') delta = adjustmentDirection === 'out' ? -qty : qty;

      const newQty = prevQty + delta;
      if (newQty < 0) {
        throw new Error(`Insufficient stock at ${location.name}. Current on-hand is ${prevQty} ${product.unit}.`);
      }

      const now = serverTimestamp();

      // Update source stock
      if (fromSnap.exists()) {
        tx.update(fromRef, {
          quantity: newQty,
          productName: product.name,
          sku: product.sku,
          locationName: location.name,
          lastMovedAt: now,
          updatedAt: now,
        });
      } else {
        tx.set(fromRef, {
          id: stockId,
          workspaceId,
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          locationId: location.id,
          locationName: location.name,
          quantity: newQty,
          reservedQty,
          minThreshold: Math.max(1, Math.round(product.reorderThreshold / 2)),
          lastMovedAt: now,
          updatedAt: now,
        });
      }

      // If transfer, increment destination location
      if (type === 'transfer' && toLocation) {
        const toStockId = `${toLocation.id}__${product.id}`;
        const toRef = doc(db, 'workspaces', workspaceId, 'stockLevels', toStockId);
        const toSnap = await tx.get(toRef);
        const toPrev = toSnap.exists() ? (toSnap.data().quantity as number) : 0;
        const toNew = toPrev + qty;

        if (toSnap.exists()) {
          tx.update(toRef, {
            quantity: toNew,
            productName: product.name,
            sku: product.sku,
            locationName: toLocation.name,
            lastMovedAt: now,
            updatedAt: now,
          });
        } else {
          tx.set(toRef, {
            id: toStockId,
            workspaceId,
            productId: product.id,
            productName: product.name,
            sku: product.sku,
            locationId: toLocation.id,
            locationName: toLocation.name,
            quantity: toNew,
            reservedQty: 0,
            minThreshold: Math.max(1, Math.round(product.reorderThreshold / 2)),
            lastMovedAt: now,
            updatedAt: now,
          });
        }
      }

      // Append immutable movement log
      const movId = makeId('mov');
      const movRef = doc(db, 'workspaces', workspaceId, 'movements', movId);
      tx.set(movRef, {
        id: movId,
        workspaceId,
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        locationId: location.id,
        locationName: location.name,
        ...(type === 'transfer' && toLocation
          ? { toLocationId: toLocation.id, toLocationName: toLocation.name }
          : {}),
        type,
        quantity: qty,
        previousQty: prevQty,
        newQty,
        reference: (reference || '').trim().slice(0, 80),
        reason: (reason || '').trim().slice(0, 240),
        performedByUid: actor.uid,
        performedByName: actor.displayName.slice(0, 120),
        movementDate: now,
        createdAt: now,
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Insufficient stock')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createPurchaseOrder(params: {
  workspaceId: string;
  poNumber: string;
  supplier: Supplier;
  location: Location;
  items: PurchaseOrderItem[];
  status: POStatus;
  expectedDate?: string;
  notes?: string;
  rationale?: string;
  actor: { uid: string; displayName: string };
}) {
  const { workspaceId, poNumber, supplier, location, items, status, expectedDate, notes, rationale, actor } = params;
  const id = makeId('po');
  const path = `workspaces/${workspaceId}/purchaseOrders/${id}`;
  const cleanItems = items.slice(0, 50).map((it) => ({
    productId: it.productId,
    sku: it.sku.slice(0, 40),
    productName: it.productName.slice(0, 160),
    orderedQty: Math.max(1, Math.round(it.orderedQty)),
    receivedQty: Math.max(0, Math.round(it.receivedQty || 0)),
    unitCost: Math.max(0, Number(it.unitCost) || 0),
  }));
  const totalAmount = cleanItems.reduce((sum, it) => sum + it.orderedQty * it.unitCost, 0);

  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'purchaseOrders', id), {
      id,
      workspaceId,
      poNumber: poNumber.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40) || `PO-${Date.now().toString().slice(-5)}`,
      supplierId: supplier.id,
      supplierName: supplier.name.slice(0, 140),
      locationId: location.id,
      locationName: location.name.slice(0, 120),
      status,
      items: cleanItems,
      totalAmount: Math.round(totalAmount * 100) / 100,
      expectedDate: (expectedDate || '').slice(0, 40),
      notes: (notes || '').slice(0, 1000),
      rationale: (rationale || '').slice(0, 600),
      createdByUid: actor.uid,
      createdByName: actor.displayName.slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePOStatus(
  workspaceId: string,
  poId: string,
  status: POStatus,
  notes?: string
) {
  const path = `workspaces/${workspaceId}/purchaseOrders/${poId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'purchaseOrders', poId), {
      status,
      ...(notes !== undefined ? { notes: notes.slice(0, 1000) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function receivePurchaseOrderGoods(params: {
  workspaceId: string;
  po: PurchaseOrder;
  receivedByProduct: Record<string, number>;
  actor: { uid: string; displayName: string };
  note?: string;
}) {
  const { workspaceId, po, receivedByProduct, actor, note } = params;
  const path = `workspaces/${workspaceId}/purchaseOrders/${po.id}`;

  try {
    await runTransaction(db, async (tx) => {
      const poRef = doc(db, 'workspaces', workspaceId, 'purchaseOrders', po.id);
      const poSnap = await tx.get(poRef);
      if (!poSnap.exists()) throw new Error('Purchase order not found.');

      const currentPO = poSnap.data() as PurchaseOrder;
      const now = serverTimestamp();

      // Pre-read all affected stock levels first (Firestore transaction rule: reads before writes)
      const stockSnapshots: Record<string, { exists: boolean; quantity: number; reservedQty: number }> = {};
      for (const item of currentPO.items) {
        const inc = Math.max(0, Math.round(receivedByProduct[item.productId] || 0));
        if (inc <= 0) continue;
        const stockId = `${currentPO.locationId}__${item.productId}`;
        const sSnap = await tx.get(doc(db, 'workspaces', workspaceId, 'stockLevels', stockId));
        stockSnapshots[item.productId] = {
          exists: sSnap.exists(),
          quantity: sSnap.exists() ? (sSnap.data().quantity as number) : 0,
          reservedQty: sSnap.exists() ? (sSnap.data().reservedQty as number) : 0,
        };
      }

      const updatedItems = currentPO.items.map((item) => {
        const inc = Math.max(0, Math.round(receivedByProduct[item.productId] || 0));
        const nextReceived = Math.min(item.orderedQty, (item.receivedQty || 0) + inc);
        return { ...item, receivedQty: nextReceived };
      });

      const allReceived = updatedItems.every((i) => i.receivedQty >= i.orderedQty);
      const anyReceived = updatedItems.some((i) => i.receivedQty > 0);
      const nextStatus: POStatus = allReceived ? 'received' : anyReceived ? 'partial' : currentPO.status;

      tx.update(poRef, {
        items: updatedItems,
        status: nextStatus,
        ...(note ? { notes: `${currentPO.notes ? currentPO.notes + '\n' : ''}${note}`.slice(0, 1000) } : {}),
        updatedAt: now,
      });

      for (const item of currentPO.items) {
        const inc = Math.max(0, Math.round(receivedByProduct[item.productId] || 0));
        if (inc <= 0) continue;
        const snap = stockSnapshots[item.productId];
        const newQty = snap.quantity + inc;
        const stockId = `${currentPO.locationId}__${item.productId}`;
        const stockRef = doc(db, 'workspaces', workspaceId, 'stockLevels', stockId);

        if (snap.exists) {
          tx.update(stockRef, {
            quantity: newQty,
            lastMovedAt: now,
            updatedAt: now,
          });
        } else {
          tx.set(stockRef, {
            id: stockId,
            workspaceId,
            productId: item.productId,
            productName: item.productName,
            sku: item.sku,
            locationId: currentPO.locationId,
            locationName: currentPO.locationName,
            quantity: newQty,
            reservedQty: 0,
            minThreshold: 10,
            lastMovedAt: now,
            updatedAt: now,
          });
        }

        const movId = makeId('mov');
        tx.set(doc(db, 'workspaces', workspaceId, 'movements', movId), {
          id: movId,
          workspaceId,
          productId: item.productId,
          productName: item.productName,
          sku: item.sku,
          locationId: currentPO.locationId,
          locationName: currentPO.locationName,
          type: 'receive',
          quantity: inc,
          previousQty: snap.quantity,
          newQty,
          reference: currentPO.poNumber,
          reason: `Goods received against ${currentPO.poNumber} from ${currentPO.supplierName}`,
          performedByUid: actor.uid,
          performedByName: actor.displayName.slice(0, 120),
          movementDate: now,
          createdAt: now,
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function acknowledgeAlert(
  workspaceId: string,
  ackId: string,
  actor: { uid: string; displayName: string },
  note?: string
) {
  const path = `workspaces/${workspaceId}/alertAcks/${ackId}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'alertAcks', ackId), {
      id: ackId,
      workspaceId,
      note: (note || 'Reviewed by team').slice(0, 300),
      acknowledgedByUid: actor.uid,
      acknowledgedByName: actor.displayName.slice(0, 120),
      acknowledgedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearAlertAck(workspaceId: string, ackId: string) {
  const path = `workspaces/${workspaceId}/alertAcks/${ackId}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'alertAcks', ackId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAIReport(
  workspaceId: string,
  report: {
    executiveSummary: string;
    highlights: { title: string; severity: 'info' | 'warning' | 'critical'; detail: string }[];
    recommendations: { sku: string; action: string; reason: string; priority: 'high' | 'medium' | 'low' }[];
    caveats?: string;
  },
  actor: { uid: string; displayName: string }
) {
  const id = makeId('air');
  const path = `workspaces/${workspaceId}/aiReports/${id}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'aiReports', id), {
      id,
      workspaceId,
      executiveSummary: report.executiveSummary.slice(0, 2000),
      highlights: report.highlights.slice(0, 10),
      recommendations: report.recommendations.slice(0, 10),
      caveats: (report.caveats || '').slice(0, 600),
      generatedByUid: actor.uid,
      generatedByName: actor.displayName.slice(0, 120),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function inviteOrAddWorkspaceMember(
  workspaceId: string,
  member: { uid: string; displayName: string; email: string; role: UserRole; assignedLocationId?: string }
) {
  const id = member.uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `workspaces/${workspaceId}/members/${id}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'members', id), {
      uid: id,
      displayName: member.displayName.trim().slice(0, 120),
      email: member.email.trim().slice(0, 200),
      role: member.role,
      assignedLocationId: member.assignedLocationId || '',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWorkspaceMember(
  workspaceId: string,
  memberUid: string,
  updates: { displayName?: string; role: UserRole; assignedLocationId?: string; active: boolean }
) {
  const path = `workspaces/${workspaceId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'members', memberUid), {
      ...(updates.displayName ? { displayName: updates.displayName.trim().slice(0, 120) } : {}),
      role: updates.role,
      assignedLocationId: updates.assignedLocationId || '',
      active: updates.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeWorkspaceMember(workspaceId: string, memberUid: string) {
  const path = `workspaces/${workspaceId}/members/${memberUid}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'members', memberUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleBusinessData(
  workspaceId: string,
  actor: { uid: string; displayName: string }
) {
  const metaPath = `workspaces/${workspaceId}/meta/demoSeed`;
  try {
    const sentinelSnap = await getDoc(doc(db, 'workspaces', workspaceId, 'meta', 'demoSeed'));
    if (sentinelSnap.exists() && sentinelSnap.data().seeded === true) {
      return;
    }

    const now = serverTimestamp();
    const daysAgo = (d: number) => Timestamp.fromDate(new Date(Date.now() - d * 24 * 60 * 60 * 1000));
    const daysFromNow = (d: number) => {
      const dt = new Date(Date.now() + d * 24 * 60 * 60 * 1000);
      return dt.toISOString().slice(0, 10);
    };

    const locations = [
      { id: 'loc_central', name: 'Central Warehouse', code: 'WH-01', type: 'warehouse', address: '420 Dockside Ave, Portland', managerName: 'Elena Vance' },
      { id: 'loc_downtown', name: 'Downtown Branch', code: 'BR-02', type: 'branch', address: '118 Alder St, Portland', managerName: 'Marcus Chen' },
      { id: 'loc_westside', name: 'Westside Outlet', code: 'OT-03', type: 'outlet', address: '890 Cedar Blvd, Beaverton', managerName: 'Priya Patel' },
    ];

    const suppliers = [
      { id: 'sup_northwind', name: 'Northwind Packaging Co.', code: 'NW-PKG', contactName: 'Hannah Brooks', email: 'orders@northwindpkg.example', phone: '+1 (503) 555-0142', address: 'Tacoma, WA', leadTimeDays: 5, paymentTerms: 'Net 30', onTimeRate: 96, notes: 'Reliable carton and protective mailer partner. Minimum 50 units per pallet order.' },
      { id: 'sup_pacific', name: 'Pacific Roasters & Goods', code: 'PC-RDS', contactName: 'Daniel Ortiz', email: 'supply@pacificgoods.example', phone: '+1 (206) 555-0188', address: 'Seattle, WA', leadTimeDays: 7, paymentTerms: 'Net 15', onTimeRate: 91, notes: 'Strong quality consistency. Peak season adds 2 days around holidays.' },
      { id: 'sup_meridian', name: 'Meridian Homeware Supply', code: 'MR-HMW', contactName: 'Clara Lindholm', email: 'wholesale@meridianhw.example', phone: '+1 (415) 555-0129', address: 'Oakland, CA', leadTimeDays: 10, paymentTerms: 'Net 45', onTimeRate: 88, notes: 'Ceramic and insulated drinkware vendor. Consolidate POs to cut freight.' },
      { id: 'sup_kestrel', name: 'Kestrel Lighting & Tech', code: 'KS-LGT', contactName: 'Tomas Novak', email: 'desk@kestrellight.example', phone: '+1 (503) 555-0194', address: 'Eugene, OR', leadTimeDays: 6, paymentTerms: 'Net 30', onTimeRate: 94, notes: 'Desk lamps, cables, and charging hubs. Supports partial shipments.' },
    ];

    const products = [
      { id: 'prd_mug_blk', sku: 'HL-MUG-BLK', name: 'Insulated Travel Mug', category: 'Drinkware', variant: 'Matte Black 16oz', unit: 'pcs', unitCost: 9.5, sellingPrice: 24.0, sup: suppliers[2], threshold: 45, reorderQty: 80, safetyStock: 20, cover: 21, stock: { loc_central: 14, loc_downtown: 8, loc_westside: 5 }, description: 'Double-wall stainless steel insulated mug with spill-resistant lid.' },
      { id: 'prd_bottle_sag', sku: 'HL-BTL-SAG', name: 'Wide-Mouth Water Bottle', category: 'Drinkware', variant: 'Sage Green 24oz', unit: 'pcs', unitCost: 11.25, sellingPrice: 29.0, sup: suppliers[2], threshold: 40, reorderQty: 75, safetyStock: 15, cover: 21, stock: { loc_central: 52, loc_downtown: 26, loc_westside: 18 }, description: 'Powder-coated steel bottle designed for daily retail volume.' },
      { id: 'prd_kettle_stl', sku: 'HL-KTL-STL', name: 'Pour-Over Gooseneck Kettle', category: 'Kitchen', variant: 'Brushed Steel 0.9L', unit: 'pcs', unitCost: 26.0, sellingPrice: 64.0, sup: suppliers[1], threshold: 20, reorderQty: 35, safetyStock: 8, cover: 24, stock: { loc_central: 6, loc_downtown: 4, loc_westside: 0 }, description: 'Precision spout kettle suitable for specialty coffee counters.' },
      { id: 'prd_beans_hou', sku: 'HL-COF-HOU', name: 'House Blend Whole Bean', category: 'Consumables', variant: '1kg Bag', unit: 'bags', unitCost: 12.8, sellingPrice: 28.5, sup: suppliers[1], threshold: 50, reorderQty: 90, safetyStock: 20, cover: 14, stock: { loc_central: 22, loc_downtown: 11, loc_westside: 7 }, description: 'Fast-moving medium roast whole bean blend across all branches.' },
      { id: 'prd_box_med', sku: 'HL-PKG-M20', name: 'Kraft Shipping Box', category: 'Packaging', variant: 'Medium 12×9×6"', unit: 'boxes', unitCost: 0.85, sellingPrice: 0.0, sup: suppliers[0], threshold: 200, reorderQty: 500, safetyStock: 80, cover: 21, stock: { loc_central: 110, loc_downtown: 45, loc_westside: 30 }, description: 'Recycled corrugated carton used for branch dispatch and fulfillment.' },
      { id: 'prd_tape_krf', sku: 'HL-PKG-TP1', name: 'Reinforced Paper Tape', category: 'Packaging', variant: '72mm Roll', unit: 'rolls', unitCost: 3.1, sellingPrice: 0.0, sup: suppliers[0], threshold: 60, reorderQty: 120, safetyStock: 20, cover: 28, stock: { loc_central: 84, loc_downtown: 22, loc_westside: 19 }, description: 'Water-activated kraft sealing tape for parcels.' },
      { id: 'prd_lamp_dsk', sku: 'HL-LGT-ARC', name: 'Adjustable Task Lamp', category: 'Lighting', variant: 'Warm Brass', unit: 'pcs', unitCost: 34.0, sellingPrice: 82.0, sup: suppliers[3], threshold: 18, reorderQty: 30, safetyStock: 6, cover: 28, stock: { loc_central: 28, loc_downtown: 9, loc_westside: 7 }, description: 'LED desk lamp with stepless dimming arm.' },
      { id: 'prd_cable_usb', sku: 'HL-TCH-USBC', name: 'Braided USB-C Cable', category: 'Tech Accessories', variant: 'Charcoal 2m', unit: 'pcs', unitCost: 4.2, sellingPrice: 16.0, sup: suppliers[3], threshold: 70, reorderQty: 150, safetyStock: 25, cover: 21, stock: { loc_central: 125, loc_downtown: 44, loc_westside: 32 }, description: 'High-durability 100W fast-charging cable.' },
      { id: 'prd_vase_ter', sku: 'HL-DEC-VAS', name: 'Fluted Ceramic Vase', category: 'Home Decor', variant: 'Raw Sandstone', unit: 'pcs', unitCost: 19.5, sellingPrice: 48.0, sup: suppliers[2], threshold: 15, reorderQty: 25, safetyStock: 5, cover: 30, stock: { loc_central: 36, loc_downtown: 14, loc_westside: 12 }, description: 'Seasonal ceramic piece — slower turnover outside spring promotions.' },
      { id: 'prd_tray_oak', sku: 'HL-DEC-TRY', name: 'Solid Oak Serving Tray', category: 'Home Decor', variant: 'Natural Oil 40cm', unit: 'pcs', unitCost: 22.0, sellingPrice: 54.0, sup: suppliers[2], threshold: 12, reorderQty: 20, safetyStock: 4, cover: 30, stock: { loc_central: 24, loc_downtown: 11, loc_westside: 9 }, description: 'Hand-finished oak tray with recessed handles.' },
      { id: 'prd_charger_pad', sku: 'HL-TCH-WRL', name: 'Qi2 Desk Charging Pad', category: 'Tech Accessories', variant: 'Slate Aluminum', unit: 'pcs', unitCost: 18.0, sellingPrice: 45.0, sup: suppliers[3], threshold: 25, reorderQty: 45, safetyStock: 10, cover: 21, stock: { loc_central: 0, loc_downtown: 2, loc_westside: 0 }, description: 'Magnetic wireless charging pad for desk setups.' },
      { id: 'prd_filter_ppr', sku: 'HL-COF-FLT', name: 'Unbleached Paper Filters', category: 'Consumables', variant: 'Pack of 100', unit: 'packs', unitCost: 2.9, sellingPrice: 8.5, sup: suppliers[1], threshold: 80, reorderQty: 160, safetyStock: 30, cover: 21, stock: { loc_central: 140, loc_downtown: 58, loc_westside: 42 }, description: 'Size 02 conical coffee filters.' },
    ];

    const batch = writeBatch(db);

    for (const loc of locations) {
      batch.set(doc(db, 'workspaces', workspaceId, 'locations', loc.id), {
        ...loc,
        workspaceId,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const sup of suppliers) {
      batch.set(doc(db, 'workspaces', workspaceId, 'suppliers', sup.id), {
        ...sup,
        workspaceId,
        active: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const p of products) {
      batch.set(doc(db, 'workspaces', workspaceId, 'products', p.id), {
        id: p.id,
        workspaceId,
        sku: p.sku,
        name: p.name,
        category: p.category,
        variant: p.variant,
        description: p.description,
        unit: p.unit,
        unitCost: p.unitCost,
        sellingPrice: p.sellingPrice,
        defaultSupplierId: p.sup.id,
        defaultSupplierName: p.sup.name,
        reorderThreshold: p.threshold,
        reorderQty: p.reorderQty,
        safetyStock: p.safetyStock,
        targetCoverDays: p.cover,
        active: true,
        createdAt: now,
        updatedAt: now,
      });

      for (const loc of locations) {
        const stockId = `${loc.id}__${p.id}`;
        const qty = (p.stock as Record<string, number>)[loc.id] ?? 0;
        const isSlow = p.id === 'prd_vase_ter' || p.id === 'prd_tray_oak';
        batch.set(doc(db, 'workspaces', workspaceId, 'stockLevels', stockId), {
          id: stockId,
          workspaceId,
          productId: p.id,
          productName: p.name,
          sku: p.sku,
          locationId: loc.id,
          locationName: loc.name,
          quantity: qty,
          reservedQty: loc.id === 'loc_central' && qty >= 5 ? 2 : 0,
          minThreshold: Math.max(2, Math.round(p.threshold / 3)),
          lastMovedAt: isSlow ? daysAgo(44) : daysAgo(2),
          updatedAt: now,
        });
      }
    }

    // Realistic historical movements spanning the last 14 days for velocity & forecast charts
    const sampleMovements: {
      id: string;
      pIdx: number;
      locIdx: number;
      type: MovementType;
      qty: number;
      prev: number;
      next: number;
      ref: string;
      reason: string;
      daysBack: number;
      toLocIdx?: number;
    }[] = [
      { id: 'mov_s01', pIdx: 0, locIdx: 1, type: 'sale', qty: 12, prev: 20, next: 8, ref: 'POS-4410', reason: 'Retail counter sales', daysBack: 1 },
      { id: 'mov_s02', pIdx: 3, locIdx: 1, type: 'sale', qty: 16, prev: 27, next: 11, ref: 'POS-4411', reason: 'Morning branch demand spike', daysBack: 1 },
      { id: 'mov_s03', pIdx: 10, locIdx: 1, type: 'sale', qty: 6, prev: 8, next: 2, ref: 'POS-4402', reason: 'Weekend tech accessory sales', daysBack: 2 },
      { id: 'mov_s04', pIdx: 4, locIdx: 0, type: 'sale', qty: 45, prev: 155, next: 110, ref: 'DSP-908', reason: 'Parcel dispatch consumption', daysBack: 2 },
      { id: 'mov_s05', pIdx: 2, locIdx: 2, type: 'sale', qty: 5, prev: 5, next: 0, ref: 'POS-4389', reason: 'Last units sold at Westside', daysBack: 3 },
      { id: 'mov_s06', pIdx: 0, locIdx: 0, type: 'transfer', qty: 10, prev: 24, next: 14, toLocIdx: 1, ref: 'TR-204', reason: 'Rebalance stock to Downtown Branch', daysBack: 3 },
      { id: 'mov_s07', pIdx: 7, locIdx: 0, type: 'receive', qty: 80, prev: 45, next: 125, ref: 'PO-2026-101', reason: 'Supplier replenishment received', daysBack: 4 },
      { id: 'mov_s08', pIdx: 3, locIdx: 0, type: 'sale', qty: 24, prev: 46, next: 22, ref: 'WHL-312', reason: 'Wholesale cafe order', daysBack: 5 },
      { id: 'mov_s09', pIdx: 1, locIdx: 1, type: 'sale', qty: 9, prev: 35, next: 26, ref: 'POS-4355', reason: 'Steady retail sell-through', daysBack: 6 },
      { id: 'mov_s10', pIdx: 2, locIdx: 0, type: 'damaged', qty: 2, prev: 8, next: 6, ref: 'DMG-108', reason: 'Dent on kettle lid during unpacking', daysBack: 6 },
      { id: 'mov_s11', pIdx: 11, locIdx: 0, type: 'sale', qty: 28, prev: 168, next: 140, ref: 'WHL-309', reason: 'Subscription cafe dispatch', daysBack: 7 },
      { id: 'mov_s12', pIdx: 0, locIdx: 2, type: 'sale', qty: 11, prev: 16, next: 5, ref: 'POS-4330', reason: 'Outlet weekend sales', daysBack: 8 },
      { id: 'mov_s13', pIdx: 6, locIdx: 1, type: 'return', qty: 1, prev: 8, next: 9, ref: 'RET-044', reason: 'Customer exchange for brass finish', daysBack: 8 },
      { id: 'mov_s14', pIdx: 3, locIdx: 1, type: 'sale', qty: 19, prev: 30, next: 11, ref: 'POS-4318', reason: 'Weekly roast sell-through', daysBack: 9 },
      { id: 'mov_s15', pIdx: 4, locIdx: 0, type: 'sale', qty: 62, prev: 217, next: 155, ref: 'DSP-890', reason: 'Online order fulfillment', daysBack: 10 },
      { id: 'mov_s16', pIdx: 5, locIdx: 0, type: 'receive', qty: 50, prev: 34, next: 84, ref: 'PO-2026-099', reason: 'Scheduled packaging restock', daysBack: 11 },
      { id: 'mov_s17', pIdx: 10, locIdx: 0, type: 'sale', qty: 10, prev: 10, next: 0, ref: 'WHL-301', reason: 'Corporate gift bundle order', daysBack: 11 },
      { id: 'mov_s18', pIdx: 7, locIdx: 1, type: 'sale', qty: 14, prev: 58, next: 44, ref: 'POS-4290', reason: 'High accessory attach rate', daysBack: 12 },
      { id: 'mov_s19', pIdx: 0, locIdx: 0, type: 'sale', qty: 18, prev: 42, next: 24, ref: 'WHL-295', reason: 'Office pantry supply order', daysBack: 13 },
      { id: 'mov_s20', pIdx: 8, locIdx: 0, type: 'adjustment', qty: 1, prev: 37, next: 36, ref: 'CNT-019', reason: 'Cycle count variance adjustment', daysBack: 44 },
      { id: 'mov_s21', pIdx: 9, locIdx: 0, type: 'receive', qty: 24, prev: 0, next: 24, ref: 'PO-2026-082', reason: 'Initial seasonal stocking', daysBack: 46 },
    ];

    for (const m of sampleMovements) {
      const p = products[m.pIdx];
      const loc = locations[m.locIdx];
      const toLoc = m.toLocIdx !== undefined ? locations[m.toLocIdx] : undefined;
      batch.set(doc(db, 'workspaces', workspaceId, 'movements', m.id), {
        id: m.id,
        workspaceId,
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        locationId: loc.id,
        locationName: loc.name,
        ...(toLoc ? { toLocationId: toLoc.id, toLocationName: toLoc.name } : {}),
        type: m.type,
        quantity: m.qty,
        previousQty: m.prev,
        newQty: m.next,
        reference: m.ref,
        reason: m.reason,
        performedByUid: actor.uid,
        performedByName: actor.displayName.slice(0, 120),
        movementDate: daysAgo(m.daysBack),
        createdAt: now,
      });
    }

    // Purchase orders covering lifecycle stages
    const samplePOs: {
      id: string;
      poNumber: string;
      supIdx: number;
      locIdx: number;
      status: POStatus;
      expectedDate: string;
      notes: string;
      rationale: string;
      daysBack: number;
      items: PurchaseOrderItem[];
    }[] = [
      {
        id: 'po_s104',
        poNumber: 'PO-2026-104',
        supIdx: 2,
        locIdx: 0,
        status: 'in_transit',
        expectedDate: daysFromNow(3),
        notes: 'Carrier tracking shared via supplier email. Dock delivery before 15:00.',
        rationale: 'Replenish Insulated Travel Mug below 45-unit threshold based on 10-day lead time.',
        daysBack: 5,
        items: [
          { productId: 'prd_mug_blk', sku: 'HL-MUG-BLK', productName: 'Insulated Travel Mug', orderedQty: 80, receivedQty: 0, unitCost: 9.5 },
        ],
      },
      {
        id: 'po_s105',
        poNumber: 'PO-2026-105',
        supIdx: 3,
        locIdx: 0,
        status: 'draft',
        expectedDate: daysFromNow(9),
        notes: 'Awaiting manager confirmation on unit quantity.',
        rationale: 'Qi2 Desk Charging Pad out of stock at Central Warehouse and Westside Outlet.',
        daysBack: 1,
        items: [
          { productId: 'prd_charger_pad', sku: 'HL-TCH-WRL', productName: 'Qi2 Desk Charging Pad', orderedQty: 50, receivedQty: 0, unitCost: 18.0 },
        ],
      },
      {
        id: 'po_s101',
        poNumber: 'PO-2026-101',
        supIdx: 3,
        locIdx: 0,
        status: 'received',
        expectedDate: daysFromNow(-4),
        notes: 'Received in full with zero carton damage.',
        rationale: 'Scheduled restock of braided charging cables.',
        daysBack: 12,
        items: [
          { productId: 'prd_cable_usb', sku: 'HL-TCH-USBC', productName: 'Braided USB-C Cable', orderedQty: 80, receivedQty: 80, unitCost: 4.2 },
        ],
      },
    ];

    for (const po of samplePOs) {
      const sup = suppliers[po.supIdx];
      const loc = locations[po.locIdx];
      const totalAmount = po.items.reduce((s, it) => s + it.orderedQty * it.unitCost, 0);
      batch.set(doc(db, 'workspaces', workspaceId, 'purchaseOrders', po.id), {
        id: po.id,
        workspaceId,
        poNumber: po.poNumber,
        supplierId: sup.id,
        supplierName: sup.name,
        locationId: loc.id,
        locationName: loc.name,
        status: po.status,
        items: po.items,
        totalAmount: Math.round(totalAmount * 100) / 100,
        expectedDate: po.expectedDate,
        notes: po.notes,
        rationale: po.rationale,
        createdByUid: actor.uid,
        createdByName: actor.displayName.slice(0, 120),
        createdAt: now,
        updatedAt: now,
      });
    }

    batch.set(doc(db, 'workspaces', workspaceId, 'meta', 'demoSeed'), {
      id: 'demoSeed',
      seeded: true,
      seededByUid: actor.uid,
      seededAt: now,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, metaPath);
  }
}
