import React, { useState } from 'react';
import { Globe, Lock, Shield, Trash2, UserPlus, Users } from 'lucide-react';
import { OperationalState, PermissionFlags, RoleKey, StateCategory } from '@shared/types';

interface PermissionsPanelProps {
  state: OperationalState;
  onMutate: (category: StateCategory, path: string, value: unknown, description: string) => void;
}

const ROLE_ORDER: RoleKey[] = ['viewer', 'analyst', 'editor', 'admin'];
const FLAG_LABELS: Array<{ key: keyof PermissionFlags; label: string }> = [
  { key: 'canView', label: 'View Dashboard' },
  { key: 'canEditWidgets', label: 'Edit Layout & Widgets' },
  { key: 'canRunSimulations', label: 'Run What-If Models' },
  { key: 'canExportData', label: 'Export Raw CSV/JSON' },
  { key: 'canManageAccess', label: 'Manage Permissions' },
];

export const PermissionsPanel: React.FC<PermissionsPanelProps> = ({ state, onMutate }) => {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<RoleKey>('analyst');

  const addInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    const next = [
      ...state.permissions.pendingInvites,
      {
        id: `inv_${Date.now().toString(36)}`,
        email: inviteEmail.trim(),
        role: inviteRole,
        status: 'draft' as const,
      },
    ];
    onMutate(
      'permissions',
      'permissions.pendingInvites',
      next,
      `Drafted invite for ${inviteEmail.trim()}`
    );
    setInviteEmail('');
  };

  const removeInvite = (id: string) => {
    const next = state.permissions.pendingInvites.filter((i) => i.id !== id);
    onMutate('permissions', 'permissions.pendingInvites', next, 'Removed pending invite');
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-8 bg-[#060913]">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-emerald-400" />
              Permissions & Access Context (Stage 4)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Unpublished access changes and pending collaborator invites are preserved across offline sessions and device switches.
            </p>
          </div>
          {state.permissions.draftChangesCount > 0 && (
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40">
              {state.permissions.draftChangesCount} pending permission edit
              {state.permissions.draftChangesCount > 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Share Scope */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { key: 'private', label: 'Private Draft', desc: 'Only you', icon: Lock },
            { key: 'team', label: 'RevOps Team', desc: 'Workspace members', icon: Users },
            { key: 'organization', label: 'Organization', desc: 'All SpectoV SSO', icon: Shield },
            { key: 'public_link', label: 'Public Read Link', desc: 'Signed URL token', icon: Globe },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = state.permissions.shareScope === opt.key;
            return (
              <button
                key={opt.key}
                onClick={() =>
                  onMutate(
                    'permissions',
                    'permissions.shareScope',
                    opt.key,
                    `Changed share scope to ${opt.label}`
                  )
                }
                className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600/20 border-indigo-500 text-white'
                    : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <Icon className={`w-4 h-4 mb-2 ${active ? 'text-indigo-400' : 'text-slate-400'}`} />
                <div className="text-xs font-semibold">{opt.label}</div>
                <div className="text-[11px] text-slate-400">{opt.desc}</div>
              </button>
            );
          })}
        </div>

        {/* Role Matrix */}
        <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 text-xs font-semibold text-slate-200">
            Role Capability Matrix
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/60 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-2.5">Capability</th>
                  {ROLE_ORDER.map((r) => (
                    <th key={r} className="px-4 py-2.5 text-center capitalize">
                      {r}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {FLAG_LABELS.map((f) => (
                  <tr key={f.key} className="hover:bg-slate-800/30">
                    <td className="px-4 py-2.5 text-slate-200 font-medium">{f.label}</td>
                    {ROLE_ORDER.map((role) => {
                      const checked = state.permissions.roles[role][f.key];
                      return (
                        <td key={role} className="px-4 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              onMutate(
                                'permissions',
                                `permissions.roles.${role}.${f.key}`,
                                e.target.checked,
                                `Toggled ${f.label} for ${role}`
                              )
                            }
                            className="rounded border-slate-600 bg-slate-950 text-indigo-500 focus:ring-indigo-500 cursor-pointer"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pending Invites */}
        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-slate-200 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-indigo-400" />
            Pending Stakeholder Invites (Unpublished Draft)
          </div>

          <form onSubmit={addInvite} className="flex flex-wrap gap-2">
            <input
              type="email"
              placeholder="colleague@company.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="flex-1 min-w-52 bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as RoleKey)}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
            >
              {ROLE_ORDER.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
            >
              Stage Invite
            </button>
          </form>

          <div className="space-y-1.5">
            {state.permissions.pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="text-slate-100 font-medium">{inv.email}</span>
                  <span className="px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 capitalize text-[10px]">
                    {inv.role}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px]">
                    {inv.status}
                  </span>
                </div>
                <button
                  onClick={() => removeInvite(inv.id)}
                  className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
