import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  FlaskConical,
  Laptop,
  Monitor,
  QrCode,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { DeviceType } from '@shared/types';
import { SyncStoreSnapshot } from '../engine/syncClient';

interface TopBarProps {
  snap: SyncStoreSnapshot;
  onTitleChange: (title: string) => void;
  onToggleOffline: () => void;
  onSimulateCrash: () => void;
  onSimulateConflict: () => void;
  onCommitCheckpoint: () => void;
  onResetWorkspace: () => void;
  onOpenHandoff: () => void;
  onOpenConflictModal: () => void;
  onToggleTelemetry: () => void;
  onOpenRecoveryBrief: () => void;
  onSwitchDevicePersona: (label: string, type: DeviceType) => void;
}

function DeviceIcon({ type, className = 'w-3.5 h-3.5' }: { type: DeviceType; className?: string }) {
  if (type === 'tablet') return <Tablet className={className} strokeWidth={1.5} />;
  if (type === 'mobile') return <Smartphone className={className} strokeWidth={1.5} />;
  if (type === 'desktop') return <Monitor className={className} strokeWidth={1.5} />;
  return <Laptop className={className} strokeWidth={1.5} />;
}

export const TopBar: React.FC<TopBarProps> = ({
  snap,
  onTitleChange,
  onToggleOffline,
  onSimulateCrash,
  onSimulateConflict,
  onCommitCheckpoint,
  onResetWorkspace,
  onOpenHandoff,
  onOpenConflictModal,
  onToggleTelemetry,
  onOpenRecoveryBrief,
  onSwitchDevicePersona,
}) => {
  const [labOpen, setLabOpen] = useState(false);
  const unresolvedConflicts = snap.conflicts.filter((c) => c.status === 'unresolved').length;
  const dirtyCount =
    snap.state.unsavedWork.dirtyFields.length +
    Object.values(snap.state.unsavedWork.widgets).filter((w) => w.dirty).length;

  const ribbonStyle = () => {
    if (unresolvedConflicts > 0) return 'bg-gradient-to-r from-rose-500 to-orange-500';
    if (snap.syncStatus === 'offline') return 'bg-gradient-to-r from-amber-500 to-orange-500';
    return 'bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600';
  };

  const bannerText = () => {
    if (unresolvedConflicts > 0) {
      return `CONFLICT DETECTED (${unresolvedConflicts}) — CLICK TO RESOLVE CONCURRENT DEVICE EDITS`;
    }
    if (snap.syncStatus === 'offline') {
      return `OFFLINE MODE — CAPTURING ALL STATE TO INDEXEDDB (${snap.outboxCount} QUEUED)`;
    }
    if (snap.syncStatus === 'reconnecting' || snap.syncStatus === 'syncing') {
      return `SYNCHRONIZING OPERATIONAL STATE · ${snap.outboxCount} PENDING`;
    }
    return `STATESYNC LIVE · CONTINUOUS CROSS-DEVICE MEMORY · ${snap.device.deviceLabel.toUpperCase()}`;
  };

  return (
    <div className="shrink-0 z-30">
      {/* Bright Vibrant Gradient Announcement Bar */}
      <div
        onClick={unresolvedConflicts > 0 ? onOpenConflictModal : undefined}
        className={`h-7 text-white flex items-center justify-center px-4 text-[10px] font-semibold tracking-[0.2em] uppercase transition-colors ${ribbonStyle()} ${
          unresolvedConflicts > 0 ? 'cursor-pointer' : ''
        }`}
      >
        <span className="truncate">{bannerText()}</span>
      </div>

      {/* Crisp White Header */}
      <header className="h-14 border-b border-slate-200/80 bg-white px-4 lg:px-10 grid grid-cols-3 items-center gap-4">
        {/* Left: Editable Workspace Title */}
        <div className="flex items-center gap-2 min-w-0">
          <input
            type="text"
            value={snap.state.unsavedWork.dashboardTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            aria-label="Dashboard title"
            className="bg-transparent hover:bg-slate-50 focus:bg-blue-50/40 border border-transparent focus:border-blue-500 rounded-md px-2.5 py-1 text-xs font-semibold tracking-wide text-slate-900 outline-none w-44 sm:w-64 truncate transition"
          />
          {dirtyCount > 0 && (
            <span
              className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold uppercase tracking-[0.1em]"
              title={`${dirtyCount} unsaved change(s)`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              {dirtyCount} Draft
            </span>
          )}
        </div>

        {/* Center: Bright Brand Wordmark */}
        <div className="flex items-center justify-center">
          <span className="text-sm sm:text-base font-bold tracking-[0.26em] uppercase bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 bg-clip-text text-transparent select-none">
            STATESYNC
          </span>
        </div>

        {/* Right: Minimal Icons + Bright Cobalt CTA */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2.5">
          {unresolvedConflicts > 0 && (
            <button
              onClick={onOpenConflictModal}
              title="Resolve concurrent conflict"
              className="p-2 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4" strokeWidth={1.6} />
            </button>
          )}

          <button
            onClick={onToggleOffline}
            title={snap.simulatedOffline ? 'Reconnect network' : 'Simulate offline mode'}
            className={`p-2 rounded-lg transition cursor-pointer ${
              snap.simulatedOffline
                ? 'bg-amber-500 text-white shadow-sm'
                : 'text-emerald-600 hover:bg-emerald-50'
            }`}
          >
            {snap.simulatedOffline ? (
              <WifiOff className="w-4 h-4" strokeWidth={1.6} />
            ) : (
              <Wifi className="w-4 h-4" strokeWidth={1.6} />
            )}
          </button>

          <button
            onClick={onCommitCheckpoint}
            title="Save clean checkpoint"
            className="p-2 rounded-lg text-slate-700 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
          >
            <Save className="w-4 h-4" strokeWidth={1.5} />
          </button>

          {/* Lab Dropdown */}
          <div className="relative">
            <button
              onClick={() => setLabOpen((v) => !v)}
              title="Simulation & Device Lab"
              className={`p-2 rounded-lg transition cursor-pointer ${
                labOpen ? 'bg-violet-50 text-violet-700' : 'text-slate-700 hover:text-violet-600 hover:bg-violet-50'
              }`}
            >
              <FlaskConical className="w-4 h-4" strokeWidth={1.5} />
            </button>

            {labOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setLabOpen(false)} />
                <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white border border-slate-200 shadow-2xl p-4 z-50 space-y-3.5">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 mb-2">
                      Device · {Math.max(1, snap.devices.filter((d) => d.online).length)} online
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { label: 'Laptop A (Chrome)', type: 'laptop' as DeviceType, short: 'Laptop' },
                        { label: 'Tablet B (Safari)', type: 'tablet' as DeviceType, short: 'Tablet' },
                        { label: 'Phone C (Mobile)', type: 'mobile' as DeviceType, short: 'Mobile' },
                      ].map((p) => {
                        const active = snap.device.deviceType === p.type;
                        return (
                          <button
                            key={p.label}
                            onClick={() => {
                              onSwitchDevicePersona(p.label, p.type);
                              setLabOpen(false);
                            }}
                            className={`flex flex-col items-center gap-1 p-2 rounded-lg border text-[10px] tracking-[0.1em] uppercase font-medium transition cursor-pointer ${
                              active
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-blue-400'
                            }`}
                          >
                            <DeviceIcon type={p.type} className="w-3.5 h-3.5" />
                            <span>{p.short}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="h-px bg-slate-200" />

                  <div className="space-y-1">
                    <button
                      onClick={() => {
                        setLabOpen(false);
                        onSimulateCrash();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-slate-700 hover:bg-rose-50 hover:text-rose-700 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-rose-500" strokeWidth={1.6} />
                      Simulate Crash &amp; Reload
                    </button>

                    <button
                      onClick={() => {
                        setLabOpen(false);
                        onSimulateConflict();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-slate-700 hover:bg-amber-50 hover:text-amber-700 transition cursor-pointer"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" strokeWidth={1.6} />
                      Simulate Offline Conflict
                    </button>

                    <button
                      onClick={() => {
                        setLabOpen(false);
                        onOpenRecoveryBrief();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-blue-500" strokeWidth={1.6} />
                      Preview Recovery Brief
                    </button>

                    <button
                      onClick={() => {
                        setLabOpen(false);
                        onToggleTelemetry();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-slate-700 hover:bg-cyan-50 hover:text-cyan-700 transition cursor-pointer"
                    >
                      <Activity className="w-3.5 h-3.5 text-cyan-600" strokeWidth={1.6} />
                      {snap.state.navigation.telemetryOpen ? 'Hide Telemetry Log' : 'Show Telemetry Log'}
                    </button>

                    <div className="h-px bg-slate-200 my-1" />

                    <button
                      onClick={() => {
                        setLabOpen(false);
                        onResetWorkspace();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-slate-400 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Reset Demo Workspace
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Bright Cobalt CTA */}
          <button
            onClick={onOpenHandoff}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-[11px] font-semibold tracking-[0.14em] uppercase transition cursor-pointer shadow-md shadow-blue-600/20"
          >
            <QrCode className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span className="hidden sm:inline">SYNC</span>
            <span className="px-1.5 py-0.5 rounded bg-white/20 text-[10px] font-mono tracking-normal text-white">
              {snap.handoffCode}
            </span>
          </button>
        </div>
      </header>
    </div>
  );
};
