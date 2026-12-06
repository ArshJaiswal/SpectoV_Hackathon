import React from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Compass,
  Layers,
  MousePointerClick,
  Shield,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { RecoveryBrief } from '@shared/types';

interface RecoveryBannerModalProps {
  brief: RecoveryBrief | null;
  visible: boolean;
  onResumeExact: () => void;
  onDismiss: () => void;
}

function formatAway(ms: number): string {
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.floor(hr / 24)}d ago`;
}

export const RecoveryBannerModal: React.FC<RecoveryBannerModalProps> = ({
  brief,
  visible,
  onResumeExact,
  onDismiss,
}) => {
  if (!visible || !brief) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-slate-900 border border-indigo-500/50 shadow-2xl shadow-indigo-500/20 overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-indigo-600/25 via-violet-600/20 to-cyan-500/15 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center animate-pulse-ring">
              <Sparkles className="w-5 h-5 text-indigo-300" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">
                StateSync Context Reconstructed
              </div>
              <div className="text-[11px] text-indigo-200/80">
                Captured from {brief.fromDeviceLabel} · Last active {formatAway(brief.awayDurationMs)}
              </div>
            </div>
          </div>
          <button
            onClick={onDismiss}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Exact Contextual Reconstruction Sentence */}
          <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 text-sm text-slate-100 leading-relaxed">
            “{brief.summarySentence}”
          </div>

          {/* 6 Operational State Dimensions Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start gap-2.5">
              <Layers className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-slate-400 text-[11px]">Workflow Stage</div>
                <div className="font-semibold text-white">
                  Stage {brief.currentStageNumber}: {brief.currentStageTitle} ({brief.workflowCompletionPct}%)
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start gap-2.5">
              <Compass className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-slate-400 text-[11px]">UI Viewport & Position</div>
                <div className="font-mono text-[11px] text-cyan-200">{brief.uiPositionSummary}</div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start gap-2.5">
              <MousePointerClick className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-slate-400 text-[11px]">Selected Component & Unsaved Edits</div>
                <div className="font-semibold text-white">
                  {brief.selectedWidgetTitle || 'Canvas Overview'} · {brief.unsavedChangesCount} unsaved edit(s)
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start gap-2.5">
              <Calculator className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-slate-400 text-[11px]">Temp Calculations & Permissions</div>
                <div className="font-semibold text-white">
                  {brief.tempCalculationsCount} calculation draft(s) · {brief.pendingPermissionEdits} access edit(s)
                </div>
              </div>
            </div>
          </div>

          {brief.hasPartialAction && brief.partialActionSummary && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 flex items-center gap-2.5 text-xs text-amber-200">
              <Wrench className="w-4 h-4 shrink-0" />
              <span>
                <strong>Unfinished Action Ready to Resume:</strong> {brief.partialActionSummary}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-300">
              <Shield className="w-3.5 h-3.5" />
              Permissions, scratchpad, and IndexedDB journal verified
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onDismiss}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Dismiss
              </button>
              <button
                onClick={onResumeExact}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-500/25 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Resume Exact Working State
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
