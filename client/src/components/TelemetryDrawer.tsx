import React from 'react';
import { Activity, Clock, Database, HardDrive, History, X } from 'lucide-react';
import { SyncStoreSnapshot } from '../engine/syncClient';

interface TelemetryDrawerProps {
  snap: SyncStoreSnapshot;
  onClose: () => void;
  onReopenRecoveryBrief: () => void;
}

export const TelemetryDrawer: React.FC<TelemetryDrawerProps> = ({
  snap,
  onClose,
  onReopenRecoveryBrief,
}) => {
  if (!snap.state.navigation.telemetryOpen) return null;

  return (
    <section className="h-56 border-t border-zinc-200 bg-white flex flex-col shrink-0 z-20">
      <div className="px-4 py-2 border-b border-zinc-200 flex items-center justify-between bg-zinc-50">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-semibold text-zinc-950 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5" />
            Operational Telemetry
          </span>
          <span className="text-zinc-500 hidden sm:inline">· {snap.lastSyncMessage}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onReopenRecoveryBrief}
            className="px-3 py-1 rounded-full bg-zinc-950 text-white text-[11px] font-semibold cursor-pointer hover:bg-zinc-800"
          >
            Preview Brief
          </button>
          <button onClick={onClose} className="p-1 rounded hover:bg-zinc-200 text-zinc-500 hover:text-zinc-950 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-zinc-200 min-h-0">
        <div className="p-3 overflow-y-auto space-y-2 text-xs">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Vector Clock &amp; Position
          </div>
          <pre className="p-2 rounded-lg bg-zinc-50 border border-zinc-200 font-mono text-[10px] text-zinc-800 overflow-x-auto">
            {JSON.stringify(snap.vectorClock, null, 2)}
          </pre>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono text-zinc-600">
            <div className="p-1.5 rounded bg-zinc-50 border border-zinc-200">
              Zoom {Math.round(snap.state.uiPosition.canvasZoom * 100)}%
            </div>
            <div className="p-1.5 rounded bg-zinc-50 border border-zinc-200">
              Scroll {snap.state.uiPosition.scrollTop}px
            </div>
          </div>
        </div>

        <div className="p-3 overflow-y-auto space-y-2 text-xs">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5" />
              IndexedDB Outbox
            </span>
            <span className="font-mono text-zinc-950">{snap.outboxCount} queued</span>
          </div>
          {snap.outboxOps.length === 0 ? (
            <div className="p-3 rounded-lg bg-zinc-50 border border-zinc-200 text-[11px] text-zinc-700 flex items-center gap-2">
              <Database className="w-3.5 h-3.5 text-zinc-500" />
              Queue empty — synced to MongoDB
            </div>
          ) : (
            <div className="space-y-1.5">
              {snap.outboxOps.map((op) => (
                <div
                  key={op.opId}
                  className="p-2 rounded-lg bg-zinc-50 border border-zinc-200 text-[11px]"
                >
                  <div className="font-medium text-zinc-950">{op.description}</div>
                  <div className="font-mono text-[10px] text-zinc-500 truncate">{op.path}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-3 overflow-y-auto space-y-2 text-xs">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <History className="w-3.5 h-3.5" />
            Operation Stream
          </div>
          <div className="space-y-1.5">
            {snap.recentOps.slice(0, 20).map((op) => (
              <div
                key={op.opId}
                className="flex items-start justify-between gap-2 p-2 rounded-lg bg-zinc-50 border border-zinc-200 text-[11px]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.2 rounded bg-white text-zinc-700 border border-zinc-200 text-[9px] font-mono">
                      {op.category}
                    </span>
                    <span className="text-zinc-900 truncate">{op.description}</span>
                  </div>
                  <div className="text-[10px] text-zinc-400 font-mono truncate mt-0.5">
                    {op.deviceLabel}
                  </div>
                </div>
                <span className="text-[10px] font-mono text-zinc-400 shrink-0">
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
