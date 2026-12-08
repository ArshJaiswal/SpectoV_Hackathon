import React from 'react';
import {
  ArrowRight,
  Calculator,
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
    <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-blue-50 via-indigo-50/70 to-violet-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white flex items-center justify-center animate-pulse-ring shadow-md shadow-blue-600/20">
              <Sparkles className="w-4 h-4" strokeWidth={1.6} />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-blue-600 font-semibold">
                From {brief.fromDeviceLabel} · {formatAway(brief.awayDurationMs)}
              </div>
              <div className="font-serif-editorial text-2xl text-slate-900">
                Session context reconstructed
              </div>
            </div>
          </div>
          <button
            onClick={onDismiss}
            className="p-1.5 rounded-lg hover:bg-white text-slate-400 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200 text-sm text-slate-800 leading-relaxed">
            “{brief.summarySentence}”
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
              <Layers className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" strokeWidth={1.6} />
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                  Workflow Stage
                </div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  Stage {brief.currentStageNumber}: {brief.currentStageTitle} ({brief.workflowCompletionPct}%)
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
              <Compass className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" strokeWidth={1.6} />
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                  UI Viewport &amp; Position
                </div>
                <div className="font-mono text-[11px] text-slate-800 mt-0.5">{brief.uiPositionSummary}</div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
              <MousePointerClick className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" strokeWidth={1.6} />
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                  Selection &amp; Drafts
                </div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {brief.selectedWidgetTitle || 'Canvas Overview'} · {brief.unsavedChangesCount} unsaved edit(s)
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
              <Calculator className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" strokeWidth={1.6} />
              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                  Calculations &amp; Permissions
                </div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {brief.tempCalculationsCount} calculation(s) · {brief.pendingPermissionEdits} access edit(s)
                </div>
              </div>
            </div>
          </div>

          {brief.hasPartialAction && brief.partialActionSummary && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-xs text-amber-900">
              <Wrench className="w-4 h-4 shrink-0 text-amber-600" strokeWidth={1.6} />
              <span>
                <strong>Unfinished Action:</strong> {brief.partialActionSummary}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-medium">
              <Shield className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.6} />
              IndexedDB &amp; MongoDB journal verified
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onDismiss}
                className="px-4 py-2 text-[11px] uppercase tracking-[0.14em] font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Dismiss
              </button>
              <button
                onClick={onResumeExact}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-[11px] uppercase tracking-[0.14em] font-semibold cursor-pointer transition shadow-md shadow-blue-600/20"
              >
                Resume Exact State
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.8} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
