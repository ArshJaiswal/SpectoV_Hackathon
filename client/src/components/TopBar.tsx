import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Database,
  Laptop,
  Monitor,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
  Wifi,
  WifiOff,
  Zap,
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
  onSwitchDevicePersona: (label: string, type: DeviceType) => void;
}

function DeviceIcon({ type, className = 'w-3.5 h-3.5' }: { type: DeviceType; className?: string }) {
  if (type === 'tablet') return <Tablet className={className} />;
  if (type === 'mobile') return <Smartphone className={className} />;
  if (type === 'desktop') return <Monitor className={className} />;
  return <Laptop className={className} />;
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
  onSwitchDevicePersona,
}) => {
  const [personaOpen, setPersonaOpen] = useState(false);
  const unresolvedConflicts = snap.conflicts.filter((c) => c.status === 'unresolved').length;
  const dirtyCount =
    snap.state.unsavedWork.dirtyFields.length +
    Object.values(snap.state.unsavedWork.widgets).filter((w) => w.dirty).length;

  const statusBadge = () => {
    if (unresolvedConflicts > 0) {
      return (
        <button
          onClick={onOpenConflictModal}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 transition animate-pulse cursor-pointer"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          {unresolvedConflicts} Conflict{unresolvedConflicts > 1 ? 's' : ''} — Resolve
        </button>
      );
    }
    if (snap.syncStatus === 'offline') {
      return (
        <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/40">
          <CloudOff className="w-3.5 h-3.5" />
          Offline · {snap.outboxCount} queued
        </span>
      );
    }
    if (snap.syncStatus === 'reconnecting' || snap.syncStatus === 'syncing') {
      return (
        <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/40">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          {snap.syncStatus === 'syncing' ? `Syncing (${snap.outboxCount})` : 'Reconnecting'}
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Synced · seq #{snap.lastAckSeq}
      </span>
    );
  };

  return (
    <header className="h-14 border-b border-slate-800/90 bg-slate-950/95 backdrop-blur px-3 lg:px-4 flex items-center justify-between gap-2 shrink-0 z-30">
      {/* Brand + Editable Dashboard Title */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <div className="hidden sm:block leading-tight">
            <div className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
              StateSync
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                MERN
              </span>
            </div>
            <div className="text-[10px] text-slate-400">Websites That Resume Themselves</div>
          </div>
        </div>

        <div className="h-6 w-px bg-slate-800 hidden sm:block" />

        <div className="flex items-center gap-2 min-w-0">
          <input
            type="text"
            value={snap.state.unsavedWork.dashboardTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            aria-label="Dashboard title"
            className="bg-slate-900/80 hover:bg-slate-900 focus:bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-md px-2.5 py-1 text-sm font-medium text-slate-100 outline-none w-44 sm:w-60 truncate transition"
          />
          {dirtyCount > 0 && (
            <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
              {dirtyCount} unsaved
            </span>
          )}
        </div>
      </div>

      {/* Center Sync Status & Device Presence */}
      <div className="hidden xl:flex items-center gap-2.5">
        {statusBadge()}

        <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300">
          <Database className="w-3 h-3 text-emerald-400" />
          <span className="text-[11px] text-slate-400">
            {snap.mongoConnected ? 'MongoDB + IDB' : 'IDB Local'}
          </span>
        </div>

        {/* Active Devices Pills */}
        <div className="relative">
          <button
            onClick={() => setPersonaOpen((v) => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-xs text-slate-200 transition cursor-pointer"
            title="Switch simulated device persona or view active devices"
          >
            <DeviceIcon type={snap.device.deviceType} className="w-3.5 h-3.5 text-indigo-400" />
            <span className="max-w-32 truncate">{snap.device.deviceLabel}</span>
            <span className="px-1.5 py-0.2 rounded-full bg-indigo-500/20 text-indigo-300 text-[10px] font-semibold">
              {Math.max(1, snap.devices.filter((d) => d.online).length)} online
            </span>
          </button>

          {personaOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-3 z-50">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Connected Devices in Session
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto mb-3">
                {snap.devices.length === 0 ? (
                  <div className="text-xs text-slate-400 py-1">
                    {snap.device.deviceLabel} (Current)
                  </div>
                ) : (
                  snap.devices.map((d) => (
                    <div
                      key={d.deviceId}
                      className="flex items-center justify-between text-xs px-2 py-1.5 rounded-lg bg-slate-950/70 border border-slate-800"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            d.online ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                        <DeviceIcon type={d.deviceType} className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                        <span className="truncate text-slate-200">
                          {d.deviceLabel}
                          {d.deviceId === snap.device.deviceId ? ' (You)' : ''}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 shrink-0">S{d.currentStage}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Quick Switch Device Persona
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: 'Laptop A (Chrome)', type: 'laptop' as DeviceType },
                  { label: 'Tablet B (Safari)', type: 'tablet' as DeviceType },
                  { label: 'Phone C (Mobile)', type: 'mobile' as DeviceType },
                ].map((p) => (
                  <button
                    key={p.label}
                    onClick={() => {
                      onSwitchDevicePersona(p.label, p.type);
                      setPersonaOpen(false);
                    }}
                    className="flex flex-col items-center gap-1 p-2 rounded-lg bg-slate-950 hover:bg-indigo-500/20 border border-slate-800 hover:border-indigo-500/40 text-[10px] text-slate-200 transition cursor-pointer"
                  >
                    <DeviceIcon type={p.type} className="w-3.5 h-3.5 text-indigo-400" />
                    <span className="truncate w-full text-center">{p.label.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Action & Hackathon Demo Controls */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div className="xl:hidden">{statusBadge()}</div>

        <button
          onClick={onToggleOffline}
          title={snap.simulatedOffline ? 'Restore network connection' : 'Simulate internet loss'}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
            snap.simulatedOffline
              ? 'bg-amber-500/20 text-amber-200 border-amber-500/50 hover:bg-amber-500/30'
              : 'bg-slate-900 text-slate-200 border-slate-700 hover:bg-slate-800'
          }`}
        >
          {snap.simulatedOffline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5 text-emerald-400" />}
          <span className="hidden md:inline">{snap.simulatedOffline ? 'Go Online' : 'Go Offline'}</span>
        </button>

        <button
          onClick={onSimulateCrash}
          title="Simulate sudden browser crash / tab reload and watch StateSync reconstruct exact context"
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900 hover:bg-rose-500/20 text-slate-200 hover:text-rose-200 border border-slate-700 hover:border-rose-500/40 transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Crash Test</span>
        </button>

        <button
          onClick={onSimulateConflict}
          title="Simulate concurrent offline edits from Tablet B to test Conflict Resolution"
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900 hover:bg-amber-500/20 text-slate-200 hover:text-amber-200 border border-slate-700 hover:border-amber-500/40 transition cursor-pointer"
        >
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden lg:inline">Test Conflict</span>
        </button>

        <button
          onClick={onOpenHandoff}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-500/30 transition cursor-pointer"
          title="Open Cross-Device QR & Handoff Code"
        >
          <QrCode className="w-3.5 h-3.5" />
          <span className="hidden sm:inline font-mono">{snap.handoffCode}</span>
        </button>

        <button
          onClick={onCommitCheckpoint}
          title="Save clean checkpoint"
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 transition cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Commit</span>
        </button>

        <button
          onClick={onToggleTelemetry}
          title="Inspect captured operational state, vector clocks, and IndexedDB op-log"
          className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
            snap.state.navigation.telemetryOpen
              ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40'
              : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onResetWorkspace}
          title="Reset demo workspace"
          className="hidden sm:flex items-center px-2 py-1.5 rounded-lg text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent hover:border-slate-800 transition cursor-pointer"
        >
          Reset
        </button>
      </div>
    </header>
  );
};
