import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testConnection } from '../firebase';
import {
  bootstrapUserWorkspace,
  seedSampleBusinessData,
  wsCol,
} from '../services/firestoreService';
import type {
  AIReport,
  AlertAck,
  ComputedProductInsight,
  Location,
  Product,
  PurchaseOrder,
  StockLevel,
  StockMovement,
  Supplier,
  UserProfile,
  UserRole,
  Workspace,
  WorkspaceMember,
} from '../types';
import { computeProductInsights } from '../utils/intelligence';

interface StockSenseContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  workspace: Workspace | null;
  loadingData: boolean;
  authError: string | null;
  toast: { message: string; type: 'success' | 'error' } | null;
  showToast: (message: string, type?: 'success' | 'error') => void;

  // Data
  locations: Location[];
  suppliers: Supplier[];
  products: Product[];
  stockLevels: StockLevel[];
  movements: StockMovement[];
  purchaseOrders: PurchaseOrder[];
  alertAcks: AlertAck[];
  aiReports: AIReport[];
  members: WorkspaceMember[];
  insights: ComputedProductInsight[];

  // Role helpers
  activeRole: UserRole;
  canManageCatalogue: boolean;
  canManageProcurement: boolean;
  canManageInventory: boolean;
  canManageAdmin: boolean;

  // Actions
  signIn: () => Promise<void>;
  logOut: () => Promise<void>;
  loadSampleData: () => Promise<void>;
  seeding: boolean;
}

const StockSenseContext = createContext<StockSenseContextValue | null>(null);

export function StockSenseProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [locations, setLocations] = useState<Location[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stockLevels, setStockLevels] = useState<StockLevel[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [alertAcks, setAlertAcks] = useState<AlertAck[]>([]);
  const [aiReports, setAiReports] = useState<AIReport[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3600);
  }, []);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (!user) {
        setProfile(null);
        setWorkspace(null);
        setLocations([]);
        setSuppliers([]);
        setProducts([]);
        setStockLevels([]);
        setMovements([]);
        setPurchaseOrders([]);
        setAlertAcks([]);
        setAiReports([]);
        setMembers([]);
        setAuthReady(true);
        return;
      }

      setLoadingData(true);
      try {
        const userProfile = await bootstrapUserWorkspace({
          uid: user.uid,
          displayName: user.displayName,
          email: user.email,
          photoURL: user.photoURL,
        });
        setProfile(userProfile);
      } catch (err) {
        console.error('Workspace bootstrap failed:', err);
        setAuthError(err instanceof Error ? err.message : 'Could not initialize your workspace.');
        setLoadingData(false);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const workspaceId = profile?.workspaceId;
  const userId = firebaseUser?.uid;

  useEffect(() => {
    if (!authReady || !userId || !workspaceId) return;

    setLoadingData(true);
    let settled = false;
    const markSettled = () => {
      if (!settled) {
        settled = true;
        setLoadingData(false);
      }
    };

    const unsubs: (() => void)[] = [];

    // Workspace doc
    unsubs.push(
      onSnapshot(
        doc(db, 'workspaces', workspaceId),
        (snap) => {
          if (snap.exists()) setWorkspace(snap.data() as Workspace);
        },
        (error) => handleFirestoreError(error, OperationType.GET, `workspaces/${workspaceId}`)
      )
    );

    // Locations
    unsubs.push(
      onSnapshot(
        query(wsCol(workspaceId, 'locations'), where('workspaceId', '==', workspaceId), limit(50)),
        (snap) => {
          setLocations(snap.docs.map((d) => d.data() as Location));
          markSettled();
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/locations`)
      )
    );

    // Suppliers
    unsubs.push(
      onSnapshot(
        query(wsCol(workspaceId, 'suppliers'), where('workspaceId', '==', workspaceId), limit(100)),
        (snap) => {
          setSuppliers(snap.docs.map((d) => d.data() as Supplier));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/suppliers`)
      )
    );

    // Products
    unsubs.push(
      onSnapshot(
        query(wsCol(workspaceId, 'products'), where('workspaceId', '==', workspaceId), limit(250)),
        (snap) => {
          setProducts(snap.docs.map((d) => d.data() as Product));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/products`)
      )
    );

    // Stock levels
    unsubs.push(
      onSnapshot(
        query(wsCol(workspaceId, 'stockLevels'), where('workspaceId', '==', workspaceId), limit(500)),
        (snap) => {
          setStockLevels(snap.docs.map((d) => d.data() as StockLevel));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/stockLevels`)
      )
    );

    // Movements (latest 200 sorted client-side to avoid composite index requirements)
    unsubs.push(
      onSnapshot(
        query(wsCol(workspaceId, 'movements'), where('workspaceId', '==', workspaceId), limit(200)),
        (snap) => {
          const rows = snap.docs.map((d) => d.data() as StockMovement);
          rows.sort((a, b) => {
            const ta = a.movementDate?.seconds ?? a.createdAt?.seconds ?? 0;
            const tb = b.movementDate?.seconds ?? b.createdAt?.seconds ?? 0;
            return tb - ta;
          });
          setMovements(rows);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/movements`)
      )
    );

    // Purchase Orders
    unsubs.push(
      onSnapshot(
        query(wsCol(workspaceId, 'purchaseOrders'), where('workspaceId', '==', workspaceId), limit(100)),
        (snap) => {
          const rows = snap.docs.map((d) => d.data() as PurchaseOrder);
          rows.sort((a, b) => {
            const ta = a.createdAt?.seconds ?? 0;
            const tb = b.createdAt?.seconds ?? 0;
            return tb - ta;
          });
          setPurchaseOrders(rows);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/purchaseOrders`)
      )
    );

    // Alert Acks
    unsubs.push(
      onSnapshot(
        query(wsCol(workspaceId, 'alertAcks'), where('workspaceId', '==', workspaceId), limit(200)),
        (snap) => {
          setAlertAcks(snap.docs.map((d) => d.data() as AlertAck));
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/alertAcks`)
      )
    );

    // AI Reports
    unsubs.push(
      onSnapshot(
        query(wsCol(workspaceId, 'aiReports'), where('workspaceId', '==', workspaceId), limit(20)),
        (snap) => {
          const rows = snap.docs.map((d) => d.data() as AIReport);
          rows.sort((a, b) => {
            const ta = a.createdAt?.seconds ?? 0;
            const tb = b.createdAt?.seconds ?? 0;
            return tb - ta;
          });
          setAiReports(rows);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/aiReports`)
      )
    );

    // Own member doc for live role sync
    unsubs.push(
      onSnapshot(
        doc(db, 'workspaces', workspaceId, 'members', userId),
        (snap) => {
          if (snap.exists()) {
            const m = snap.data() as WorkspaceMember;
            setProfile((prev) => (prev && prev.role !== m.role ? { ...prev, role: m.role } : prev));
          }
        },
        () => {
          // Ignore if member doc not yet visible
        }
      )
    );

    const timer = window.setTimeout(markSettled, 2500);
    return () => {
      window.clearTimeout(timer);
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, userId, workspaceId]);

  const activeRole: UserRole = profile?.role || 'staff';
  const canManageAdmin = activeRole === 'owner' || activeRole === 'admin';
  const canManageCatalogue = ['owner', 'admin', 'inventory_manager'].includes(activeRole);
  const canManageProcurement = ['owner', 'admin', 'inventory_manager', 'purchasing'].includes(activeRole);
  const canManageInventory = ['owner', 'admin', 'inventory_manager', 'branch_manager', 'staff'].includes(activeRole);

  // Admin-only members list listener (respects strict PII isolation rule)
  useEffect(() => {
    if (!authReady || !userId || !workspaceId || !canManageAdmin) {
      setMembers([]);
      return;
    }
    const unsub = onSnapshot(
      query(wsCol(workspaceId, 'members'), limit(100)),
      (snap) => {
        setMembers(snap.docs.map((d) => d.data() as WorkspaceMember));
      },
      (error) => {
        console.warn('Could not load members list:', error);
      }
    );
    return unsub;
  }, [authReady, userId, workspaceId, canManageAdmin]);

  const insights = useMemo(() => {
    return computeProductInsights(products, stockLevels, movements, suppliers, locations, purchaseOrders, {
      targetCoverDays: workspace?.defaultTargetCoverDays || 21,
      leadTimeBufferDays: workspace?.defaultBufferDays || 3,
      demandMultiplier: 1,
      slowMoverDays: workspace?.slowMoverDays || 28,
    });
  }, [products, stockLevels, movements, suppliers, locations, purchaseOrders, workspace]);

  const signIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        setAuthError(err?.message || 'Sign-in failed. Please try again.');
      }
    }
  }, []);

  const logOut = useCallback(async () => {
    await signOut(auth);
  }, []);

  const loadSampleData = useCallback(async () => {
    if (!workspaceId || !firebaseUser || !profile) return;
    setSeeding(true);
    try {
      await seedSampleBusinessData(workspaceId, {
        uid: firebaseUser.uid,
        displayName: profile.displayName,
      });
      showToast('Sample business data loaded into your workspace.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load sample data.', 'error');
    } finally {
      setSeeding(false);
    }
  }, [workspaceId, firebaseUser, profile, showToast]);

  const value: StockSenseContextValue = {
    authReady,
    firebaseUser,
    profile,
    workspace,
    loadingData,
    authError,
    toast,
    showToast,
    locations,
    suppliers,
    products,
    stockLevels,
    movements,
    purchaseOrders,
    alertAcks,
    aiReports,
    members,
    insights,
    activeRole,
    canManageCatalogue,
    canManageProcurement,
    canManageInventory,
    canManageAdmin,
    signIn,
    logOut,
    loadSampleData,
    seeding,
  };

  return <StockSenseContext.Provider value={value}>{children}</StockSenseContext.Provider>;
}

export function useStockSense() {
  const ctx = useContext(StockSenseContext);
  if (!ctx) throw new Error('useStockSense must be used inside StockSenseProvider');
  return ctx;
}
