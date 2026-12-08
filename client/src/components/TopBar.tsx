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
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-zinc-950 text-white hover:bg-zinc-800 transition cursor-pointer"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          {unresolvedConflicts} Conflict
        </button>
      );
    }
    if (snap.syncStatus === 'offline') {
      return (
        <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-zinc-100 text-zinc-900 border border-zinc-300">
          <CloudOff className="w-3.5 h-3.5 text-zinc-600" />
          Offline · {snap.outboxCount}
        </span>
      );
    }
    if (snap.syncStatus === 'reconnecting' || snap.syncStatus === 'syncing') {
      return (
        <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-zinc-100 text-zinc-700 border border-zinc-200">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          Syncing
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-zinc-50 text-zinc-700 border border-zinc-200">
        <CheckCircle2 className="w-3.5 h-3.5 text-zinc-950" />
        Synced
      </span>
    );
  };

  return (
    <header className="h-15 border-b border-zinc-200 bg-white px-4 lg:px-8 flex items-center justify-between gap-4 shrink-0 z-30">
      {/* Left: Brand & Editable Workspace Title */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-zinc-950 text-white flex items-center justify-center shrink-0">
          <Zap className="w-4 h-4 fill-white" />
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm font-semibold tracking-tight text-zinc-950 hidden sm:inline">
            StateSync
          </span>
          <span className="text-zinc-300 hidden sm:inline">/</span>
          <input
            type="text"
            value={snap.state.unsavedWork.dashboardTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            aria-label="Dashboard title"
            className="bg-transparent hover:bg-zinc-100 focus:bg-zinc-50 border border-transparent focus:border-zinc-300 rounded-lg px-2.5 py-1 text-sm font-medium text-zinc-950 outline-none w-44 sm:w-64 truncate transition"
          />
          {dirtyCount > 0 && (
            <span
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-zinc-100 text-zinc-700 border border-zinc-200"
              title={`${dirtyCount} unsaved change(s)`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-zinc-950 animate-pulse" />
              Draft
            </span>
          )}
        </div>
      </div>

      {/* Right: Clean Light Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {renderStatusPill()}

        <button
          onClick={onToggleOffline}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
            snap.simulatedOffline
              ? 'bg-zinc-950 text-white border-zinc-950 hover:bg-zinc-800'
              : 'bg-white text-zinc-700 border-zinc-200 hover:border-zinc-400 hover:text-zinc-950'
          }`}
        >
          {snap.simulatedOffline ? (
            <WifiOff className="w-3.5 h-3.5" />
          ) : (
            <Wifi className="w-3.5 h-3.5" />
          )}
          <span className="hidden sm:inline">
            {snap.simulatedOffline ? 'Reconnect' : 'Offline'}
          </span>
        </button>

        <button
          onClick={onOpenHandoff}
          className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold bg-zinc-950 hover:bg-zinc-800 text-white transition cursor-pointer shadow-sm"
        >
          <QrCode className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Share</span>
          <span className="font-mono text-[11px] text-zinc-300">{snap.handoffCode}</span>
        </button>

        <button
          onClick={onCommitCheckpoint}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
            dirtyCount > 0
              ? 'bg-zinc-100 hover:bg-zinc-200 text-zinc-950 border-zinc-300'
              : 'bg-white hover:bg-zinc-50 text-zinc-500 border-zinc-200 hover:text-zinc-950'
          }`}
        >
          <Save className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Save</span>
        </button>

        {/* Demo Lab Dropdown */}
        <div className="relative">
          <button
            onClick={() => setLabOpen((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white hover:bg-zinc-50 text-zinc-700 border border-zinc-200 hover:border-zinc-400 transition cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Lab</span>
            <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition ${labOpen ? 'rotate-180' : ''}`} />
          </button>

          {labOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setLabOpen(false)} />
              <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-white border border-zinc-200 shadow-2xl p-3 z-50 space-y-3">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
                    Device Identity · {Math.max(1, snap.devices.filter((d) => d.online).length)} online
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
                              ? 'bg-zinc-950 text-white border-zinc-950 font-semibold'
                              : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:border-zinc-400'
                          }`}
                        >
                          <DeviceIcon type={p.type} className="w-3.5 h-3.5" />
                          <span>{p.short}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="h-px bg-zinc-200" />

                <div className="space-y-1">
                  <button
                    onClick={() => {
                      setLabOpen(false);
                      onSimulateCrash();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-zinc-500" />
                    Simulate Crash &amp; Reload
                  </button>

                  <button
                    onClick={() => {
                      setLabOpen(false);
                      onSimulateConflict();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 transition cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-zinc-500" />
                    Simulate Offline Conflict
                  </button>

                  <button
                    onClick={() => {
                      setLabOpen(false);
                      onOpenRecoveryBrief();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-zinc-500" />
                    Preview Recovery Brief
                  </button>

                  <button
                    onClick={() => {
                      setLabOpen(false);
                      onToggleTelemetry();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950 transition cursor-pointer"
                  >
                    <Activity className="w-3.5 h-3.5 text-zinc-500" />
                    {snap.state.navigation.telemetryOpen ? 'Hide Telemetry Log' : 'Show Telemetry Log'}
                  </button>

                  <div className="h-px bg-zinc-200 my-1" />

                  <button
                    onClick={() => {
                      setLabOpen(false);
                      onResetWorkspace();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 transition cursor-pointer"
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
