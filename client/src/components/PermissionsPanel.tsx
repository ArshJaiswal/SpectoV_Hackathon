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
    <div className="flex-1 overflow-y-auto p-6 lg:p-10 bg-[#F5F7FB]">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-blue-600 font-semibold mb-1.5">
              Stage 04 · Security Context
            </div>
            <h2 className="font-serif-editorial text-4xl font-normal text-slate-900 leading-tight">
              Access on your <span className="italic text-blue-600">terms.</span>
            </h2>
            <p className="text-xs text-slate-500 mt-2">
              Unpublished access changes and staged collaborator invites persist across offline sessions and device switches.
            </p>
          </div>
          {state.permissions.draftChangesCount > 0 && (
            <span className="px-3 py-1.5 rounded-full text-[10px] tracking-[0.14em] uppercase font-semibold bg-amber-50 text-amber-700 border border-amber-200">
              {state.permissions.draftChangesCount} Pending Edit
              {state.permissions.draftChangesCount > 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Share Scope */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { key: 'private', label: 'Private Draft', desc: 'Only you', icon: Lock },
            { key: 'team', label: 'RevOps Team', desc: 'Workspace members', icon: Users },
            { key: 'organization', label: 'Organization', desc: 'All SpectoV SSO', icon: Shield },
            { key: 'public_link', label: 'Public Link', desc: 'Signed URL token', icon: Globe },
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
                className={`p-5 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white border-blue-600 shadow-md shadow-blue-600/20'
                    : 'bg-white border-slate-200 text-slate-900 hover:border-blue-400 shadow-xs'
                }`}
              >
                <Icon
                  strokeWidth={1.6}
                  className={`w-4 h-4 mb-3 ${active ? 'text-white' : 'text-blue-600'}`}
                />
                <div className="text-xs font-semibold tracking-wide">{opt.label}</div>
                <div className={`text-[11px] mt-0.5 ${active ? 'text-blue-100' : 'text-slate-400'}`}>
                  {opt.desc}
                </div>
              </button>
            );
          })}
        </div>

        {/* Role Matrix */}
        <div className="rounded-xl bg-white border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 text-[10px] uppercase tracking-[0.18em] font-semibold text-slate-500">
            Role Capability Matrix
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-400 uppercase text-[10px] tracking-[0.16em] border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3 font-semibold">Capability</th>
                  {ROLE_ORDER.map((r) => (
                    <th key={r} className="px-5 py-3 text-center font-semibold">
                      {r}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {FLAG_LABELS.map((f) => (
                  <tr key={f.key} className="hover:bg-blue-50/30">
                    <td className="px-5 py-3.5 text-slate-800 font-medium">{f.label}</td>
                    {ROLE_ORDER.map((role) => {
                      const checked = state.permissions.roles[role][f.key];
                      return (
                        <td key={role} className="px-5 py-3.5 text-center">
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
                            className="rounded border-slate-300 bg-white accent-blue-600 cursor-pointer"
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
        <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-4">
          <div className="text-[10px] uppercase tracking-[0.18em] font-semibold text-slate-500 flex items-center gap-2">
            <UserPlus className="w-3.5 h-3.5 text-blue-600" strokeWidth={1.6} />
            Staged Collaborator Invites
          </div>

          <form onSubmit={addInvite} className="flex flex-wrap gap-2">
            <input
              type="email"
              placeholder="colleague@company.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="flex-1 min-w-52 rounded-lg bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white px-3.5 py-2 text-xs text-slate-900 outline-none placeholder:text-slate-400"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as RoleKey)}
              className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none"
            >
              {ROLE_ORDER.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] tracking-[0.14em] uppercase font-semibold cursor-pointer transition"
            >
              Stage Invite
            </button>
          </form>

          <div className="space-y-1.5">
            {state.permissions.pendingInvites.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-slate-900 font-medium">{inv.email}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white text-blue-700 border border-blue-200 uppercase text-[10px] tracking-[0.1em] font-semibold">
                    {inv.role}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 uppercase text-[10px] tracking-[0.1em]">
                    {inv.status}
                  </span>
                </div>
                <button
                  onClick={() => removeInvite(inv.id)}
                  className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
