import React from 'react';
import { Activity, Clock, Database, HardDrive, History, X } from 'lucide-react';
import { SyncStoreSnapshot } from '../engine/syncClient';

interface TelemetryDrawerProps {
  snap: SyncStoreSnapshot;
  onClose: () => void;
  onReopenRecoveryBrief: () => void;
}

const CATEGORY_COLORS: Record<string, string> = {
  navigation: 'bg-sky-500/20 text-sky-300',
  uiPosition: 'bg-cyan-500/20 text-cyan-300',
  workflow: 'bg-indigo-500/20 text-indigo-300',
  selection: 'bg-violet-500/20 text-violet-300',
  unsavedWork: 'bg-amber-500/20 text-amber-300',
  tempCalculations: 'bg-emerald-500/20 text-emerald-300',
  permissions: 'bg-rose-500/20 text-rose-300',
  partialActions: 'bg-fuchsia-500/20 text-fuchsia-300',
};

export const TelemetryDrawer: React.FC<TelemetryDrawerProps> = ({
  snap,
  onClose,
  onReopenRecoveryBrief,
}) => {
  if (!snap.state.navigation.telemetryOpen) return null;

  return (
    <section className="h-60 border-t border-slate-800 bg-slate-950/95 backdrop-blur flex flex-col shrink-0 z-20">
      <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-semibold text-cyan-300 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" />
            StateSync Live Telemetry & Operational Journal
          </span>
          <span className="text-slate-400 hidden sm:inline">· {snap.lastSyncMessage}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onReopenRecoveryBrief}
            className="px-2.5 py-1 rounded-md bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 text-[11px] font-medium cursor-pointer"
          >
            Preview Recovery Brief
          </button>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-800 text-slate-400 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800 min-h-0">
        {/* Column 1: Vector Clock & Captured Dimensions */}
        <div className="p-3 overflow-y-auto space-y-2 text-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            Vector Clock & UI Position
          </div>
          <pre className="p-2 rounded-lg bg-slate-900 border border-slate-800 font-mono text-[10px] text-indigo-200 overflow-x-auto">
            {JSON.stringify(snap.vectorClock, null, 2)}
          </pre>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono text-slate-300">
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
              Zoom: {Math.round(snap.state.uiPosition.canvasZoom * 100)}%
            </div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
              ScrollY: {snap.state.uiPosition.scrollTop}px
            </div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
              Selected: {snap.state.selection.selectedWidgetId || 'none'}
            </div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
              Stage: {snap.state.workflow.currentStage}/5
            </div>
          </div>
        </div>

        {/* Column 2: IndexedDB Offline Outbox */}
        <div className="p-3 overflow-y-auto space-y-2 text-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-amber-400" />
              IndexedDB Offline Outbox
            </span>
            <span className="font-mono text-amber-300">{snap.outboxCount} pending</span>
          </div>
          {snap.outboxOps.length === 0 ? (
            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 text-[11px] text-emerald-300 flex items-center gap-2">
              <Database className="w-3.5 h-3.5" />
              Outbox empty — all operations synced to MongoDB!
            </div>
          ) : (
            <div className="space-y-1.5">
              {snap.outboxOps.map((op) => (
                <div
                  key={op.opId}
                  className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px]"
                >
                  <div className="font-medium text-amber-200">{op.description}</div>
                  <div className="font-mono text-[10px] text-amber-300/70 truncate">{op.path}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Column 3: Captured Operational Log */}
        <div className="p-3 overflow-y-auto space-y-2 text-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-cyan-400" />
            Recent Operational State Stream
          </div>
          <div className="space-y-1.5">
            {snap.recentOps.slice(0, 20).map((op) => (
              <div
                key={op.opId}
                className="flex items-start justify-between gap-2 p-2 rounded-lg bg-slate-900/80 border border-slate-800 text-[11px]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.2 rounded text-[9px] font-semibold ${
                        CATEGORY_COLORS[op.category] || 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {op.category}
                    </span>
                    <span className="text-slate-200 truncate">{op.description}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono truncate mt-0.5">
                    {op.deviceLabel} · {op.path}
                  </div>
                </div>
                <span className="text-[10px] font-mono text-slate-500 shrink-0">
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
