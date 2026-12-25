import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useStockSense } from '../context/StockSenseContext';
import {
  inviteOrAddWorkspaceMember,
  removeWorkspaceMember,
  updateWorkspaceMember,
} from '../services/firestoreService';
import { ROLE_DESCRIPTIONS, ROLE_LABELS, type UserRole } from '../types';
import {
  Field,
  inputClass,
  Modal,
  primaryBtnClass,
  secondaryBtnClass,
  selectClass,
} from '../components/ui';

const ROLE_ORDER: UserRole[] = ['owner', 'admin', 'inventory_manager', 'purchasing', 'branch_manager', 'staff'];

export function TeamView() {
  const { workspace, profile, members, locations, canManageAdmin, showToast } = useStockSense();
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    uid: '',
    displayName: '',
    email: '',
    role: 'staff' as UserRole,
    assignedLocationId: '',
  });

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspace) return;
    if (!form.uid.trim() || !form.displayName.trim() || !form.email.trim()) {
      showToast('Member ID, name, and email are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      await inviteOrAddWorkspaceMember(workspace.id, form);
      showToast('Team member access added.');
      setModalOpen(false);
      setForm({ uid: '', displayName: '', email: '', role: 'staff', assignedLocationId: '' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add member.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (memberUid: string, role: UserRole, active: boolean, assignedLocationId?: string) => {
    if (!workspace) return;
    try {
      await updateWorkspaceMember(workspace.id, memberUid, { role, active, assignedLocationId });
      showToast('Member permissions updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update member.', 'error');
    }
  };

  const handleRemove = async (memberUid: string) => {
    if (!workspace) return;
    try {
      await removeWorkspaceMember(workspace.id, memberUid);
      showToast('Member removed from workspace.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove member.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#64748B]">
            Your active role: <strong className="text-[#111827]">{ROLE_LABELS[profile?.role || 'staff']}</strong>
            {' · '}Workspace ID: <span className="font-mono">{workspace?.id}</span>
          </p>
        </div>
        {canManageAdmin && (
          <button onClick={() => setModalOpen(true)} className={primaryBtnClass}>
            <Plus className="w-4 h-4" />
            Add Team Member
          </button>
        )}
      </div>

      {canManageAdmin ? (
        <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E2E6EC]">
            <h2 className="text-base font-semibold text-[#111827]">Workspace Members</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Access rules are enforced server-side in Firestore Security Rules.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F8FA] text-[#64748B] border-b border-[#E2E6EC]">
                <tr>
                  <th className="py-3 px-4 font-medium">Member</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium">Assigned Location</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {members.map((m) => (
                  <tr key={m.uid}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#111827]">{m.displayName}</div>
                      <div className="text-[11px] text-[#64748B]">{m.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      {m.role === 'owner' ? (
                        <span className="font-medium text-[#0F4C5C]">{ROLE_LABELS.owner}</span>
                      ) : (
                        <select
                          value={m.role}
                          onChange={(e) =>
                            handleRoleChange(m.uid, e.target.value as UserRole, m.active, m.assignedLocationId)
                          }
                          className="h-8 px-2 text-xs bg-white border border-[#CDD4DE] rounded-md"
                        >
                          {ROLE_ORDER.filter((r) => r !== 'owner').map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {m.role === 'owner' ? (
                        <span className="text-[#64748B]">All locations</span>
                      ) : (
                        <select
                          value={m.assignedLocationId || ''}
                          onChange={(e) => handleRoleChange(m.uid, m.role, m.active, e.target.value)}
                          className="h-8 px-2 text-xs bg-white border border-[#CDD4DE] rounded-md"
                        >
                          <option value="">All locations</option>
                          {locations.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span className={m.active ? 'text-[#15803D] font-medium' : 'text-[#B91C1C] font-medium'}>
                        {m.active ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {m.role !== 'owner' && (
                        <button
                          onClick={() => handleRemove(m.uid)}
                          className="p-1 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                          aria-label={`Remove ${m.displayName}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 text-sm text-[#4B5563]">
          Member directory management is restricted to Business Owners and Administrators.
        </div>
      )}

      {/* Role Permissions Guide */}
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-5">
        <h2 className="text-base font-semibold text-[#111827] mb-3">Role Responsibility Guide</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ROLE_ORDER.map((r) => (
            <div key={r} className="pb-3 border-b border-[#E2E6EC]">
              <div className="text-xs font-semibold text-[#111827]">{ROLE_LABELS[r]}</div>
              <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{ROLE_DESCRIPTIONS[r]}</p>
            </div>
          ))}
        </div>
      </div>

      <Modal
        open={modalOpen}
        title="Add Team Member"
        subtitle="Grant role-based workspace access to an authenticated user UID."
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddMember} className="space-y-4">
          <Field label="User UID" required hint="Firebase Auth UID of the teammate">
            <input
              value={form.uid}
              onChange={(e) => setForm({ ...form, uid: e.target.value })}
              className={`${inputClass} font-mono`}
            />
          </Field>
          <Field label="Display Name" required>
            <input
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Email Address" required>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Role" required>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
              className={selectClass}
            >
              {ROLE_ORDER.filter((r) => r !== 'owner').map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Assigned Location (Optional)">
            <select
              value={form.assignedLocationId}
              onChange={(e) => setForm({ ...form, assignedLocationId: e.target.value })}
              className={selectClass}
            >
              <option value="">All locations</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#E2E6EC]">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={primaryBtnClass}>
              {saving ? 'Adding...' : 'Add Member'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
