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
    <div className="fixed inset-0 z-50 bg-zinc-950/35 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-3xl bg-white border border-zinc-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-zinc-950" />
            <div>
              <h3 className="text-sm font-semibold text-zinc-950">
                Concurrent Offline Conflicts ({unresolved.length})
              </h3>
              <p className="text-[11px] text-zinc-500">
                Vector clock analysis flagged concurrent edits on the same field across devices.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-400 hover:text-zinc-950 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {unresolved.length === 0 ? (
            <div className="text-center py-8 text-xs text-zinc-700 flex flex-col items-center gap-2">
              <Check className="w-8 h-8 text-zinc-950" />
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
                  className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-zinc-950">{c.label}</div>
                      <div className="text-[11px] font-mono text-zinc-500">{c.path}</div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-zinc-950 text-white text-[10px] font-semibold uppercase">
                      Concurrent
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-white border border-zinc-200 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-zinc-950">
                          This Device ({c.localOp.deviceLabel})
                        </span>
                        <span className="font-mono text-[10px] text-zinc-400">
                          {new Date(c.localOp.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <pre className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-900 font-mono text-xs overflow-x-auto">
                        {formatVal(c.localOp.value)}
                      </pre>
                      <button
                        onClick={() => onResolve(c.conflictId, 'local')}
                        className="w-full py-2 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white font-semibold cursor-pointer transition"
                      >
                        Keep Mine
                      </button>
                    </div>

                    <div className="p-3.5 rounded-xl bg-white border border-zinc-200 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-zinc-700">
                          Peer ({c.remoteOp.deviceLabel})
                        </span>
                        <span className="font-mono text-[10px] text-zinc-400">
                          {new Date(c.remoteOp.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <pre className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-800 font-mono text-xs overflow-x-auto">
                        {formatVal(c.remoteOp.value)}
                      </pre>
                      <button
                        onClick={() => onResolve(c.conflictId, 'remote')}
                        className="w-full py-2 rounded-full bg-zinc-100 hover:bg-zinc-200 text-zinc-950 font-semibold border border-zinc-300 cursor-pointer transition"
                      >
                        Accept Peer
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <GitMerge className="w-3.5 h-3.5 text-zinc-500" />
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
                      className="flex-1 bg-white border border-zinc-200 rounded-xl px-3 py-1.5 text-xs text-zinc-950 outline-none placeholder:text-zinc-400"
                    />
                    <button
                      onClick={() => {
                        const raw = customDrafts[c.conflictId];
                        const val = isNumeric
                          ? Number(raw || suggestedAverage)
                          : raw || c.remoteOp.value;
                        onResolve(c.conflictId, 'merged', val);
                      }}
                      className="px-4 py-1.5 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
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
