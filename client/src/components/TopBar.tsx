import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  CloudOff,
  FlaskConical,
  Laptop,
  Monitor,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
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
  onOpenRecoveryBrief: () => void;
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
  onOpenRecoveryBrief,
  onSwitchDevicePersona,
}) => {
  const [labOpen, setLabOpen] = useState(false);
  const unresolvedConflicts = snap.conflicts.filter((c) => c.status === 'unresolved').length;
  const dirtyCount =
    snap.state.unsavedWork.dirtyFields.length +
    Object.values(snap.state.unsavedWork.widgets).filter((w) => w.dirty).length;

  const renderStatusPill = () => {
    if (unresolvedConflicts > 0) {
      return (
        <button
          onClick={onOpenConflictModal}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/40 hover:bg-rose-500/25 transition animate-pulse cursor-pointer"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          {unresolvedConflicts} Conflict
        </button>
      );
    }
    if (snap.syncStatus === 'offline') {
      return (
        <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-amber-500/15 text-amber-300 border border-amber-500/35">
          <CloudOff className="w-3.5 h-3.5" />
          Offline · {snap.outboxCount} queued
        </span>
      );
    }
    if (snap.syncStatus === 'reconnecting' || snap.syncStatus === 'syncing') {
      return (
        <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-sky-500/15 text-sky-300 border border-sky-500/35">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          Syncing
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Synced
      </span>
    );
  };

  return (
    <header className="h-14 border-b border-white/[0.07] bg-[#090d18]/90 backdrop-blur-md px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0 z-30">
      {/* Left: Brand & Editable Workspace Title */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0">
          <Zap className="w-4 h-4 text-white" />
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-bold tracking-tight text-white hidden sm:inline">
            StateSync
          </span>
          <span className="text-slate-700 hidden sm:inline">/</span>
          <input
            type="text"
            value={snap.state.unsavedWork.dashboardTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            aria-label="Dashboard title"
            className="bg-transparent hover:bg-white/[0.04] focus:bg-white/[0.06] border border-transparent focus:border-indigo-500/60 rounded-lg px-2.5 py-1 text-sm font-medium text-slate-100 outline-none w-44 sm:w-64 truncate transition"
          />
          {dirtyCount > 0 && (
            <span
              className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 text-amber-300"
              title={`${dirtyCount} unsaved change(s)`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              Unsaved
            </span>
          )}
        </div>
      </div>

      {/* Right: Essential Actions + Demo Lab Menu */}
      <div className="flex items-center gap-2 shrink-0">
        {renderStatusPill()}

        <button
          onClick={onToggleOffline}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
            snap.simulatedOffline
              ? 'bg-amber-500/20 text-amber-200 border-amber-500/40 hover:bg-amber-500/30'
              : 'bg-white/[0.04] text-slate-300 border-white/[0.08] hover:bg-white/[0.08]'
          }`}
        >
          {snap.simulatedOffline ? (
            <WifiOff className="w-3.5 h-3.5" />
          ) : (
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
          )}
          <span className="hidden sm:inline">
            {snap.simulatedOffline ? 'Reconnect' : 'Go Offline'}
          </span>
        </button>

        <button
          onClick={onOpenHandoff}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-500/25 transition cursor-pointer"
        >
          <QrCode className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Share</span>
          <span className="font-mono text-[11px] text-indigo-100/90">{snap.handoffCode}</span>
        </button>

        <button
          onClick={onCommitCheckpoint}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
            dirtyCount > 0
              ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
              : 'bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 border-white/[0.08]'
          }`}
        >
          <Save className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Save</span>
        </button>

        {/* Demo Lab & Device Controls Dropdown */}
        <div className="relative">
          <button
            onClick={() => setLabOpen((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 border border-white/[0.08] transition cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Demo Lab</span>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition ${labOpen ? 'rotate-180' : ''}`} />
          </button>

          {labOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setLabOpen(false)} />
              <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-[#0e1424] border border-white/10 shadow-2xl p-3 z-50 space-y-3">
                {/* Active Device Persona */}
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Active Device · {Math.max(1, snap.devices.filter((d) => d.online).length)} online
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { label: 'Laptop A (Chrome)', type: 'laptop' as DeviceType, short: 'Laptop A' },
                      { label: 'Tablet B (Safari)', type: 'tablet' as DeviceType, short: 'Tablet B' },
                      { label: 'Phone C (Mobile)', type: 'mobile' as DeviceType, short: 'Phone C' },
                    ].map((p) => {
                      const active = snap.device.deviceType === p.type;
                      return (
                        <button
                          key={p.label}
                          onClick={() => {
                            onSwitchDevicePersona(p.label, p.type);
                            setLabOpen(false);
                          }}
                          className={`flex flex-col items-center gap-1 p-2 rounded-xl border text-[11px] transition cursor-pointer ${
                            active
                              ? 'bg-indigo-500/20 border-indigo-500/50 text-white'
                              : 'bg-white/[0.03] border-white/[0.06] text-slate-300 hover:bg-white/[0.07]'
                          }`}
                        >
                          <DeviceIcon type={p.type} className="w-3.5 h-3.5 text-indigo-400" />
                          <span>{p.short}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="h-px bg-white/[0.07]" />

                {/* Simulation & Debug Actions */}
                <div className="space-y-1">
                  <button
                    onClick={() => {
                      setLabOpen(false);
                      onSimulateCrash();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-slate-200 hover:bg-rose-500/15 hover:text-rose-200 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-rose-400" />
                    Simulate Crash &amp; Reload
                  </button>

                  <button
                    onClick={() => {
                      setLabOpen(false);
                      onSimulateConflict();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-slate-200 hover:bg-amber-500/15 hover:text-amber-200 transition cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    Simulate Offline Conflict
                  </button>

                  <button
                    onClick={() => {
                      setLabOpen(false);
                      onOpenRecoveryBrief();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-slate-200 hover:bg-indigo-500/15 hover:text-indigo-200 transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                    Preview Recovery Brief
                  </button>

                  <button
                    onClick={() => {
                      setLabOpen(false);
                      onToggleTelemetry();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-slate-200 hover:bg-cyan-500/15 hover:text-cyan-200 transition cursor-pointer"
                  >
                    <Activity className="w-3.5 h-3.5 text-cyan-400" />
                    {snap.state.navigation.telemetryOpen ? 'Hide Telemetry Log' : 'Show Telemetry Log'}
                  </button>

                  <div className="h-px bg-white/[0.07] my-1" />

                  <button
                    onClick={() => {
                      setLabOpen(false);
                      onResetWorkspace();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-slate-400 hover:bg-white/[0.05] hover:text-slate-200 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Reset Demo Workspace
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
