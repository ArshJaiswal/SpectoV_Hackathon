import React from 'react';
import { Activity, Clock, Database, HardDrive, History, X } from 'lucide-react';
import { SyncStoreSnapshot } from '../engine/syncClient';

interface TelemetryDrawerProps {
  snap: SyncStoreSnapshot;
  onClose: () => void;
  onReopenRecoveryBrief: () => void;
}

const CAT_BADGE: Record<string, string> = {
  navigation: 'bg-sky-50 text-sky-700 border-sky-200',
  uiPosition: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  workflow: 'bg-blue-50 text-blue-700 border-blue-200',
  selection: 'bg-violet-50 text-violet-700 border-violet-200',
  unsavedWork: 'bg-amber-50 text-amber-700 border-amber-200',
  tempCalculations: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  permissions: 'bg-rose-50 text-rose-700 border-rose-200',
  partialActions: 'bg-orange-50 text-orange-700 border-orange-200',
};

export const TelemetryDrawer: React.FC<TelemetryDrawerProps> = ({
  snap,
  onClose,
  onReopenRecoveryBrief,
}) => {
  if (!snap.state.navigation.telemetryOpen) return null;

  return (
    <section className="h-56 border-t border-slate-200 bg-white flex flex-col shrink-0 z-20">
      <div className="px-4 lg:px-8 py-2 border-b border-slate-200 flex items-center justify-between bg-slate-50">
        <div className="flex items-center gap-3 text-xs">
          <span className="text-[10px] uppercase tracking-[0.16em] font-semibold text-blue-600 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" strokeWidth={1.6} />
            Operational Telemetry
          </span>
          <span className="text-slate-400 hidden sm:inline">· {snap.lastSyncMessage}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onReopenRecoveryBrief}
            className="px-3 py-1 rounded-md bg-blue-600 text-white text-[10px] uppercase tracking-[0.14em] font-semibold cursor-pointer hover:bg-blue-700"
          >
            Preview Brief
          </button>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer">
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 min-h-0">
        <div className="p-3 overflow-y-auto space-y-2 text-xs">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-blue-600" strokeWidth={1.5} />
            Vector Clock &amp; Position
          </div>
          <pre className="p-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[10px] text-slate-800 overflow-x-auto">
            {JSON.stringify(snap.vectorClock, null, 2)}
          </pre>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono text-slate-600">
            <div className="p-1.5 rounded bg-slate-50 border border-slate-200">
              Zoom {Math.round(snap.state.uiPosition.canvasZoom * 100)}%
            </div>
            <div className="p-1.5 rounded bg-slate-50 border border-slate-200">
              Scroll {snap.state.uiPosition.scrollTop}px
            </div>
          </div>
        </div>

        <div className="p-3 overflow-y-auto space-y-2 text-xs">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-amber-500" strokeWidth={1.5} />
              IndexedDB Outbox
            </span>
            <span className="font-mono text-slate-900">{snap.outboxCount} queued</span>
          </div>
          {snap.outboxOps.length === 0 ? (
            <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200 text-[11px] text-emerald-800 flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.6} />
              Queue empty — synced to MongoDB
            </div>
          ) : (
            <div className="space-y-1.5">
              {snap.outboxOps.map((op) => (
                <div
                  key={op.opId}
                  className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px]"
                >
                  <div className="font-medium text-amber-950">{op.description}</div>
                  <div className="font-mono text-[10px] text-amber-700 truncate">{op.path}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-3 overflow-y-auto space-y-2 text-xs">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-violet-600" strokeWidth={1.5} />
            Operation Stream
          </div>
          <div className="space-y-1.5">
            {snap.recentOps.slice(0, 20).map((op) => (
              <div
                key={op.opId}
                className="flex items-start justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.2 rounded border text-[9px] font-mono ${
                        CAT_BADGE[op.category] || 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {op.category}
                    </span>
                    <span className="text-slate-900 truncate">{op.description}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                    {op.deviceLabel}
                  </div>
                </div>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  {new Date(op.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
