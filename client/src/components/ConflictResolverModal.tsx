import React, { useState } from 'react';
import { Check, GitMerge, X } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-gradient-to-r from-rose-50 to-amber-50">
          <div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-rose-600 font-semibold">
              Vector Clock Conflict ({unresolved.length})
            </div>
            <h3 className="font-serif-editorial text-2xl text-slate-900">
              Resolve concurrent edits
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white text-slate-400 hover:text-slate-900 cursor-pointer">
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {unresolved.length === 0 ? (
            <div className="text-center py-8 text-xs text-emerald-700 flex flex-col items-center gap-2">
              <Check className="w-7 h-7 text-emerald-600" strokeWidth={1.8} />
              All state conflicts resolved and merged cleanly.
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
                  className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-900">{c.label}</div>
                      <div className="text-[11px] font-mono text-slate-500">{c.path}</div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] tracking-[0.14em] uppercase font-semibold">
                      Concurrent
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-4 rounded-xl bg-white border border-blue-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-blue-600">
                          This Device ({c.localOp.deviceLabel})
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {new Date(c.localOp.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <pre className="p-2.5 rounded-lg bg-blue-50/50 border border-blue-100 text-slate-900 font-mono text-xs overflow-x-auto">
                        {formatVal(c.localOp.value)}
                      </pre>
                      <button
                        onClick={() => onResolve(c.conflictId, 'local')}
                        className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] tracking-[0.14em] uppercase font-semibold cursor-pointer transition"
                      >
                        Keep Mine
                      </button>
                    </div>

                    <div className="p-4 rounded-xl bg-white border border-amber-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-amber-600">
                          Peer ({c.remoteOp.deviceLabel})
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {new Date(c.remoteOp.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <pre className="p-2.5 rounded-lg bg-amber-50/50 border border-amber-100 text-slate-800 font-mono text-xs overflow-x-auto">
                        {formatVal(c.remoteOp.value)}
                      </pre>
                      <button
                        onClick={() => onResolve(c.conflictId, 'remote')}
                        className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] tracking-[0.14em] uppercase font-semibold cursor-pointer transition"
                      >
                        Accept Peer
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <GitMerge className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.6} />
                    <input
                      type={isNumeric ? 'number' : 'text'}
                      placeholder={
                        isNumeric
                          ? `Custom merged value (e.g. ${suggestedAverage})`
                          : 'Enter custom merged value...'
                      }
                      value={customDrafts[c.conflictId] ?? ''}
                      onChange={(e) =>
                        setCustomDrafts((prev) => ({ ...prev, [c.conflictId]: e.target.value }))
                      }
                      className="flex-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none placeholder:text-slate-400"
                    />
                    <button
                      onClick={() => {
                        const raw = customDrafts[c.conflictId];
                        const val = isNumeric
                          ? Number(raw || suggestedAverage)
                          : raw || c.remoteOp.value;
                        onResolve(c.conflictId, 'merged', val);
                      }}
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] tracking-[0.14em] uppercase font-semibold cursor-pointer"
                    >
                      Custom Merge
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
