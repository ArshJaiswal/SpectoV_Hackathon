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
    <div className="fixed inset-0 z-50 bg-zinc-950/35 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-white border border-zinc-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-zinc-950 text-white flex items-center justify-center animate-pulse-ring">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-zinc-950">
                StateSync Context Reconstructed
              </div>
              <div className="text-[11px] text-zinc-500">
                From {brief.fromDeviceLabel} · {formatAway(brief.awayDurationMs)}
              </div>
            </div>
          </div>
          <button
            onClick={onDismiss}
            className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-400 hover:text-zinc-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 text-sm text-zinc-900 leading-relaxed">
            “{brief.summarySentence}”
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 flex items-start gap-2.5">
              <Layers className="w-4 h-4 text-zinc-950 shrink-0 mt-0.5" />
              <div>
                <div className="text-zinc-500 text-[11px]">Workflow Stage</div>
                <div className="font-semibold text-zinc-950 mt-0.5">
                  Stage {brief.currentStageNumber}: {brief.currentStageTitle} ({brief.workflowCompletionPct}%)
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 flex items-start gap-2.5">
              <Compass className="w-4 h-4 text-zinc-950 shrink-0 mt-0.5" />
              <div>
                <div className="text-zinc-500 text-[11px]">UI Viewport &amp; Position</div>
                <div className="font-mono text-[11px] text-zinc-800 mt-0.5">{brief.uiPositionSummary}</div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 flex items-start gap-2.5">
              <MousePointerClick className="w-4 h-4 text-zinc-950 shrink-0 mt-0.5" />
              <div>
                <div className="text-zinc-500 text-[11px]">Selection &amp; Drafts</div>
                <div className="font-semibold text-zinc-950 mt-0.5">
                  {brief.selectedWidgetTitle || 'Canvas Overview'} · {brief.unsavedChangesCount} unsaved edit(s)
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 flex items-start gap-2.5">
              <Calculator className="w-4 h-4 text-zinc-950 shrink-0 mt-0.5" />
              <div>
                <div className="text-zinc-500 text-[11px]">Calculations &amp; Permissions</div>
                <div className="font-semibold text-zinc-950 mt-0.5">
                  {brief.tempCalculationsCount} calculation(s) · {brief.pendingPermissionEdits} access edit(s)
                </div>
              </div>
            </div>
          </div>

          {brief.hasPartialAction && brief.partialActionSummary && (
            <div className="p-3.5 rounded-xl bg-zinc-100 border border-zinc-300 flex items-center gap-2.5 text-xs text-zinc-900">
              <Wrench className="w-4 h-4 shrink-0 text-zinc-950" />
              <span>
                <strong>Unfinished Action:</strong> {brief.partialActionSummary}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
              <Shield className="w-3.5 h-3.5 text-zinc-700" />
              IndexedDB &amp; MongoDB operational journal verified
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onDismiss}
                className="px-4 py-2 rounded-full text-xs font-medium text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 cursor-pointer"
              >
                Dismiss
              </button>
              <button
                onClick={onResumeExact}
                className="flex items-center gap-2 px-5 py-2 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer transition shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                Resume Exact State
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
