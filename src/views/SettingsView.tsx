import React, { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import {
  deleteLocation,
  saveLocation,
  updateWorkspaceSettings,
} from '../services/firestoreService';
import type { CurrencyCode, Location, LocationType } from '../types';
import {
  dangerBtnClass,
  Field,
  inputClass,
  Modal,
  primaryBtnClass,
  secondaryBtnClass,
  selectClass,
} from '../components/ui';

export function SettingsView() {
  const { workspace, locations, canManageAdmin, loadSampleData, seeding, products, showToast } = useStockSense();

  const [wsForm, setWsForm] = useState({
    name: workspace?.name || '',
    currency: (workspace?.currency || 'USD') as CurrencyCode,
    defaultTargetCoverDays: String(workspace?.defaultTargetCoverDays || 21),
    defaultBufferDays: String(workspace?.defaultBufferDays || 3),
    slowMoverDays: String(workspace?.slowMoverDays || 28),
  });
  const [savingWs, setSavingWs] = useState(false);

  const [locModalOpen, setLocModalOpen] = useState(false);
  const [editingLoc, setEditingLoc] = useState<Location | null>(null);
  const [savingLoc, setSavingLoc] = useState(false);
  const [locForm, setLocForm] = useState({
    name: '',
    code: '',
    type: 'branch' as LocationType,
    address: '',
    managerName: '',
    active: true,
  });

  useEffect(() => {
    if (!workspace) return;
    setWsForm({
      name: workspace.name,
      currency: workspace.currency,
      defaultTargetCoverDays: String(workspace.defaultTargetCoverDays),
      defaultBufferDays: String(workspace.defaultBufferDays),
      slowMoverDays: String(workspace.slowMoverDays),
    });
  }, [workspace]);

  const handleSaveWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace) return;
    setSavingWs(true);
    try {
      await updateWorkspaceSettings(workspace.id, {
        name: wsForm.name,
        currency: wsForm.currency,
        defaultTargetCoverDays: Number(wsForm.defaultTargetCoverDays) || 21,
        defaultBufferDays: Number(wsForm.defaultBufferDays) || 3,
        slowMoverDays: Number(wsForm.slowMoverDays) || 28,
      });
      showToast('Workspace rules saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSavingWs(false);
    }
  };

  const openCreateLoc = () => {
    setEditingLoc(null);
    setLocForm({ name: '', code: '', type: 'branch', address: '', managerName: '', active: true });
    setLocModalOpen(true);
  };

  const openEditLoc = (loc: Location) => {
    setEditingLoc(loc);
    setLocForm({
      name: loc.name,
      code: loc.code,
      type: loc.type,
      address: loc.address || '',
      managerName: loc.managerName || '',
      active: loc.active,
    });
    setLocModalOpen(true);
  };

  const handleSaveLoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace) return;
    if (!locForm.name.trim() || !locForm.code.trim()) {
      showToast('Location name and code are required.', 'error');
      return;
    }
    setSavingLoc(true);
    try {
      await saveLocation(workspace.id, { id: editingLoc?.id, ...locForm });
      showToast(editingLoc ? 'Location updated.' : 'Location created.');
      setLocModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save location.', 'error');
    } finally {
      setSavingLoc(false);
    }
  };

  const handleDeleteLoc = async () => {
    if (!workspace || !editingLoc) return;
    try {
      await deleteLocation(workspace.id, editingLoc.id);
      showToast('Location removed.');
      setLocModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete location.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Workspace & Alert Rules */}
      <form onSubmit={handleSaveWorkspace} className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-[#111827]">Workspace &amp; Default Alert Rules</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Default parameters applied across low-stock notifications, slow-moving checks, and replenishment estimates.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="sm:col-span-2">
            <Field label="Business / Workspace Name" required>
              <input
                value={wsForm.name}
                onChange={(e) => setWsForm({ ...wsForm, name: e.target.value })}
                className={inputClass}
                disabled={!canManageAdmin}
              />
            </Field>
          </div>
          <Field label="Currency">
            <select
              value={wsForm.currency}
              onChange={(e) => setWsForm({ ...wsForm, currency: e.target.value as CurrencyCode })}
              className={selectClass}
              disabled={!canManageAdmin}
            >
              {(['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD'] as CurrencyCode[]).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Target Cover (Days)">
            <input
              type="number"
              min={1}
              max={365}
              value={wsForm.defaultTargetCoverDays}
              onChange={(e) => setWsForm({ ...wsForm, defaultTargetCoverDays: e.target.value })}
              className={`${inputClass} font-mono`}
              disabled={!canManageAdmin}
            />
          </Field>
          <Field label="Lead-Time Buffer (Days)">
            <input
              type="number"
              min={0}
              max={90}
              value={wsForm.defaultBufferDays}
              onChange={(e) => setWsForm({ ...wsForm, defaultBufferDays: e.target.value })}
              className={`${inputClass} font-mono`}
              disabled={!canManageAdmin}
            />
          </Field>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <Field label="Slow-Moving Cutoff (Days)" hint="Flag stocked items with no sales beyond this window">
            <input
              type="number"
              min={7}
              max={365}
              value={wsForm.slowMoverDays}
              onChange={(e) => setWsForm({ ...wsForm, slowMoverDays: e.target.value })}
              className={`${inputClass} font-mono`}
              disabled={!canManageAdmin}
            />
          </Field>
          <div className="sm:col-span-2 flex justify-end gap-3">
            {canManageAdmin && (
              <button type="submit" disabled={savingWs} className={primaryBtnClass}>
                {savingWs ? 'Saving...' : 'Save Workspace Rules'}
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Locations */}
      <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E6EC] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#111827]">Warehouses &amp; Branch Locations</h2>
            <p className="text-xs text-[#64748B] mt-0.5">Storage areas tracked in Stock by Location and transfers.</p>
          </div>
          {canManageAdmin && (
            <button onClick={openCreateLoc} className={primaryBtnClass}>
              <Plus className="w-4 h-4" />
              Add Location
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F7F8FA] text-[#64748B] border-b border-[#E2E6EC]">
              <tr>
                <th className="py-3 px-4 font-medium">Location</th>
                <th className="py-3 px-4 font-medium">Code</th>
                <th className="py-3 px-4 font-medium">Type</th>
                <th className="py-3 px-4 font-medium">Manager</th>
                <th className="py-3 px-4 font-medium">Address</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              {locations.map((loc) => (
                <tr key={loc.id}>
                  <td className="py-3 px-4 font-semibold text-[#111827]">{loc.name}</td>
                  <td className="py-3 px-4 font-mono text-[#64748B]">{loc.code}</td>
                  <td className="py-3 px-4 capitalize text-[#4B5563]">{loc.type}</td>
                  <td className="py-3 px-4 text-[#4B5563]">{loc.managerName || '—'}</td>
                  <td className="py-3 px-4 text-[#64748B]">{loc.address || '—'}</td>
                  <td className="py-3 px-4 text-right">
                    {canManageAdmin && (
                      <button
                        onClick={() => openEditLoc(loc)}
                        className="p-1 text-[#64748B] hover:text-[#111827] cursor-pointer"
                        aria-label={`Edit ${loc.name}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {locations.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#64748B]">
                    No locations configured yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Explicit Demo Seed Utility */}
      {canManageAdmin && products.length === 0 && (
        <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#111827]">Load Sample Business Dataset</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Populate 3 fictional locations, 4 suppliers, 12 products, historical movements, and 3 purchase orders once.
            </p>
          </div>
          <button onClick={loadSampleData} disabled={seeding} className={secondaryBtnClass}>
            {seeding ? 'Loading...' : 'Load Sample Data'}
          </button>
        </div>
      )}

      <Modal
        open={locModalOpen}
        title={editingLoc ? 'Edit Location' : 'Add Location'}
        onClose={() => setLocModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveLoc} className="space-y-4">
          <Field label="Location Name" required>
            <input
              value={locForm.name}
              onChange={(e) => setLocForm({ ...locForm, name: e.target.value })}
              className={inputClass}
              placeholder="Central Warehouse"
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Code" required>
              <input
                value={locForm.code}
                onChange={(e) => setLocForm({ ...locForm, code: e.target.value })}
                className={`${inputClass} font-mono`}
                placeholder="WH-01"
              />
            </Field>
            <Field label="Type" required>
              <select
                value={locForm.type}
                onChange={(e) => setLocForm({ ...locForm, type: e.target.value as LocationType })}
                className={selectClass}
              >
                <option value="warehouse">Warehouse</option>
                <option value="branch">Branch</option>
                <option value="outlet">Outlet</option>
                <option value="storage">Storage</option>
              </select>
            </Field>
          </div>
          <Field label="Manager Name">
            <input
              value={locForm.managerName}
              onChange={(e) => setLocForm({ ...locForm, managerName: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Address">
            <input
              value={locForm.address}
              onChange={(e) => setLocForm({ ...locForm, address: e.target.value })}
              className={inputClass}
            />
          </Field>
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E2E6EC]">
            <div>
              {editingLoc && (
                <button type="button" onClick={handleDeleteLoc} className={dangerBtnClass}>
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button type="button" onClick={() => setLocModalOpen(false)} className={secondaryBtnClass}>
                Cancel
              </button>
              <button type="submit" disabled={savingLoc} className={primaryBtnClass}>
                {savingLoc ? 'Saving...' : 'Save Location'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
