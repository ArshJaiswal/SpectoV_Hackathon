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
  if (type === 'tablet') return <Tablet className={className} strokeWidth={1.4} />;
  if (type === 'mobile') return <Smartphone className={className} strokeWidth={1.4} />;
  if (type === 'desktop') return <Monitor className={className} strokeWidth={1.4} />;
  return <Laptop className={className} strokeWidth={1.4} />;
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

  const bannerText = () => {
    if (unresolvedConflicts > 0) {
      return `CONFLICT DETECTED (${unresolvedConflicts}) — RESOLVE CONCURRENT DEVICE EDITS`;
    }
    if (snap.syncStatus === 'offline') {
      return `OFFLINE MODE — CAPTURING ALL STATE TO INDEXEDDB (${snap.outboxCount} QUEUED)`;
    }
    if (snap.syncStatus === 'reconnecting' || snap.syncStatus === 'syncing') {
      return `SYNCHRONIZING OPERATIONAL STATE · ${snap.outboxCount} PENDING`;
    }
    return `COLLECTION 01 · CONTINUOUS CROSS-DEVICE STATE SYNC · ${snap.device.deviceLabel.toUpperCase()}`;
  };

  return (
    <div className="shrink-0 z-30">
      {/* Top Black Announcement Strip */}
      <div
        onClick={unresolvedConflicts > 0 ? onOpenConflictModal : undefined}
        className={`h-7 bg-[#0a0a0a] text-white flex items-center justify-center px-4 text-[10px] font-medium tracking-[0.2em] uppercase ${
          unresolvedConflicts > 0 ? 'cursor-pointer hover:bg-zinc-900' : ''
        }`}
      >
        <span className="truncate">{bannerText()}</span>
      </div>

      {/* Main Editorial Header */}
      <header className="h-14 border-b border-zinc-200 bg-white px-4 lg:px-10 grid grid-cols-3 items-center gap-4">
        {/* Left: Workspace Title */}
        <div className="flex items-center gap-2 min-w-0">
          <input
            type="text"
            value={snap.state.unsavedWork.dashboardTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            aria-label="Dashboard title"
            className="bg-transparent hover:bg-zinc-50 focus:bg-zinc-50 border border-transparent focus:border-zinc-300 px-2 py-1 text-xs font-medium tracking-wide text-zinc-900 outline-none w-44 sm:w-64 truncate transition"
          />
          {dirtyCount > 0 && (
            <span
              className="hidden md:inline-block text-[10px] tracking-[0.14em] uppercase text-zinc-400"
              title={`${dirtyCount} unsaved change(s)`}
            >
              · {dirtyCount} Draft
            </span>
          )}
        </div>

        {/* Center: Editorial Wordmark */}
        <div className="flex items-center justify-center">
          <span className="text-sm sm:text-base font-medium tracking-[0.3em] uppercase text-zinc-950 select-none">
            STATESYNC
          </span>
        </div>

        {/* Right: Minimal Thin Icons + Sharp Black CTA */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2.5">
          {unresolvedConflicts > 0 && (
            <button
              onClick={onOpenConflictModal}
              title="Resolve concurrent conflict"
              className="p-2 text-zinc-950 hover:bg-zinc-100 transition cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4" strokeWidth={1.4} />
            </button>
          )}

          <button
            onClick={onToggleOffline}
            title={snap.simulatedOffline ? 'Reconnect network' : 'Simulate offline mode'}
            className={`p-2 transition cursor-pointer ${
              snap.simulatedOffline
                ? 'bg-zinc-950 text-white'
                : 'text-zinc-800 hover:bg-zinc-100'
            }`}
          >
            {snap.simulatedOffline ? (
              <WifiOff className="w-4 h-4" strokeWidth={1.4} />
            ) : (
              <Wifi className="w-4 h-4" strokeWidth={1.4} />
            )}
          </button>

          <button
            onClick={onCommitCheckpoint}
            title="Save clean checkpoint"
            className="p-2 text-zinc-800 hover:bg-zinc-100 transition cursor-pointer"
          >
            <Save className="w-4 h-4" strokeWidth={1.4} />
          </button>

          {/* Lab Dropdown */}
          <div className="relative">
            <button
              onClick={() => setLabOpen((v) => !v)}
              title="Simulation & Device Lab"
              className={`p-2 transition cursor-pointer ${
                labOpen ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-800 hover:bg-zinc-100'
              }`}
            >
              <FlaskConical className="w-4 h-4" strokeWidth={1.4} />
            </button>

            {labOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setLabOpen(false)} />
                <div className="absolute right-0 mt-2 w-72 bg-white border border-zinc-200 shadow-2xl p-4 z-50 space-y-3.5">
                  <div>
                    <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-400 mb-2">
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
                            className={`flex flex-col items-center gap-1 p-2 border text-[10px] tracking-[0.1em] uppercase transition cursor-pointer ${
                              active
                                ? 'bg-zinc-950 text-white border-zinc-950'
                                : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-950'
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
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-zinc-800 hover:bg-zinc-100 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.4} />
                      Simulate Crash &amp; Reload
                    </button>

                    <button
                      onClick={() => {
                        setLabOpen(false);
                        onSimulateConflict();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-zinc-800 hover:bg-zinc-100 transition cursor-pointer"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.4} />
                      Simulate Offline Conflict
                    </button>

                    <button
                      onClick={() => {
                        setLabOpen(false);
                        onOpenRecoveryBrief();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-zinc-800 hover:bg-zinc-100 transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.4} />
                      Preview Recovery Brief
                    </button>

                    <button
                      onClick={() => {
                        setLabOpen(false);
                        onToggleTelemetry();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-zinc-800 hover:bg-zinc-100 transition cursor-pointer"
                    >
                      <Activity className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.4} />
                      {snap.state.navigation.telemetryOpen ? 'Hide Telemetry Log' : 'Show Telemetry Log'}
                    </button>

                    <div className="h-px bg-zinc-200 my-1" />

                    <button
                      onClick={() => {
                        setLabOpen(false);
                        onResetWorkspace();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs text-zinc-400 hover:bg-zinc-100 hover:text-zinc-950 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.4} />
                      Reset Demo Workspace
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Sharp Rectangular Black CTA matching BAG [1] style */}
          <button
            onClick={onOpenHandoff}
            className="flex items-center gap-2 px-3.5 py-2 bg-[#0a0a0a] hover:bg-zinc-800 text-white text-[11px] font-medium tracking-[0.14em] uppercase transition cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" strokeWidth={1.4} />
            <span className="hidden sm:inline">SYNC</span>
            <span className="px-1.5 py-0.5 bg-zinc-800 text-[10px] font-mono tracking-normal text-zinc-200">
              {snap.handoffCode}
            </span>
          </button>
        </div>
      </header>
    </div>
  );
};
