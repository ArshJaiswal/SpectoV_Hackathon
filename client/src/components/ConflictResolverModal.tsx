import React, { useState } from 'react';
import { AlertTriangle, Check, GitMerge, X } from 'lucide-react';
import { ConflictRecord } from '@shared/types';

interface ConflictResolverModalProps {
  open: boolean;
  conflicts: ConflictRecord[];
  onResolve: (conflictId: string, choice: 'local' | 'remote' | 'merged', customValue?: unknown) => void;
  onClose: () => void;
}

function formatVal(val: unknown): string {
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return String(val);
  }
  return JSON.stringify(val, null, 2);
}

export const ConflictResolverModal: React.FC<ConflictResolverModalProps> = ({
  open,
  conflicts,
  onResolve,
  onClose,
}) => {
  const [customDrafts, setCustomDrafts] = useState<Record<string, string>>({});

  if (!open) return null;

  const unresolved = conflicts.filter((c) => c.status === 'unresolved');

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-3xl bg-slate-900 border border-rose-500/40 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-6 py-4 bg-rose-500/10 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
            <div>
              <h3 className="text-sm font-bold text-white">
                Concurrent Offline Conflict Resolution ({unresolved.length} unresolved)
              </h3>
              <p className="text-[11px] text-slate-300">
                Vector clock analysis detected concurrent edits on the same field across disconnected devices.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {unresolved.length === 0 ? (
            <div className="text-center py-8 text-xs text-emerald-300 flex flex-col items-center gap-2">
              <Check className="w-8 h-8" />
              All state conflicts resolved and merged cleanly!
            </div>
          ) : (
            unresolved.map((c) => {
              const isNumeric =
                typeof c.localOp.value === 'number' && typeof c.remoteOp.value === 'number';
              const suggestedAverage = isNumeric
                ? Math.round((Number(c.localOp.value) + Number(c.remoteOp.value)) / 2)
                : '';

              return (
                <div
                  key={c.conflictId}
                  className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-white">{c.label}</div>
                      <div className="text-[11px] font-mono text-slate-400">{c.path}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-semibold uppercase">
                      Concurrent Vector Clock
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {/* Local Version */}
                    <div className="p-3 rounded-xl bg-indigo-950/30 border border-indigo-500/40 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-indigo-300">
                          This Device ({c.localOp.deviceLabel})
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {new Date(c.localOp.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <pre className="p-2 rounded-lg bg-slate-950 text-indigo-100 font-mono text-xs overflow-x-auto">
                        {formatVal(c.localOp.value)}
                      </pre>
                      <button
                        onClick={() => onResolve(c.conflictId, 'local')}
                        className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                      >
                        Keep This Device&apos;s Edit
                      </button>
                    </div>

                    {/* Remote Version */}
                    <div className="p-3 rounded-xl bg-amber-950/25 border border-amber-500/40 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-amber-300">
                          Peer Device ({c.remoteOp.deviceLabel})
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {new Date(c.remoteOp.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <pre className="p-2 rounded-lg bg-slate-950 text-amber-100 font-mono text-xs overflow-x-auto">
                        {formatVal(c.remoteOp.value)}
                      </pre>
                      <button
                        onClick={() => onResolve(c.conflictId, 'remote')}
                        className="w-full py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold cursor-pointer"
                      >
                        Accept Peer Edit
                      </button>
                    </div>
                  </div>

                  {/* Custom Merge Row */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <GitMerge className="w-3.5 h-3.5 text-emerald-400" />
                    <input
                      type={isNumeric ? 'number' : 'text'}
                      placeholder={
                        isNumeric
                          ? `Custom merged value (e.g. midpoint ${suggestedAverage})`
                          : 'Enter custom merged value...'
                      }
                      value={customDrafts[c.conflictId] ?? ''}
                      onChange={(e) =>
                        setCustomDrafts((prev) => ({ ...prev, [c.conflictId]: e.target.value }))
                      }
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
                    />
                    <button
                      onClick={() => {
                        const raw = customDrafts[c.conflictId];
                        const val = isNumeric
                          ? Number(raw || suggestedAverage)
                          : raw || c.remoteOp.value;
                        onResolve(c.conflictId, 'merged', val);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Apply Custom Merge
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
