import React from 'react';
import { AlertCircle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { getWorkflowCompletionPct } from '@shared/stateEngine';
import { OperationalState, StateCategory } from '@shared/types';

interface ReviewPublishPanelProps {
  state: OperationalState;
  onMutate: (category: StateCategory, path: string, value: unknown, description: string) => void;
  onCommitCheckpoint: () => void;
}

const CHECKLIST_LABELS: Record<string, string> = {
  qa_metrics: 'Verified KPI formulas & what-if bounds',
  verify_permissions: 'Reviewed role matrix & share scope',
  notify_stakeholders: 'Ready to send invites & publish dashboard',
};

export const ReviewPublishPanel: React.FC<ReviewPublishPanelProps> = ({
  state,
  onMutate,
  onCommitCheckpoint,
}) => {
  const dirtyWidgets = Object.values(state.unsavedWork.widgets).filter((w) => w.dirty);
  const dirtyFormulas = Object.values(state.tempCalculations.draftFormulas).filter((f) => f.dirty);
  const completionPct = getWorkflowCompletionPct(state);

  const allChecked = Object.values(state.partialActions.pendingPublishChecklist).every(Boolean);

  return (
    <div className="flex-1 overflow-y-auto p-6 lg:p-10 bg-[#fcfcfb]">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-6">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-zinc-400 mb-1.5">
              Stage 05 · Final Sign-Off
            </div>
            <h2 className="font-serif-editorial text-4xl font-normal text-zinc-950 leading-tight">
              Review &amp; <span className="italic">release.</span>
            </h2>
            <p className="text-xs text-zinc-500 mt-2">
              Audit uncommitted edits, temporary formulas, and partial actions before deploying live.
            </p>
          </div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] px-3 py-1.5 bg-white text-zinc-950 border border-zinc-200">
            Workflow {completionPct}%
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="p-5 bg-white border border-zinc-200">
            <div className="text-[10px] uppercase tracking-[0.16em] text-zinc-400">
              Unsaved Widget Edits
            </div>
            <div className="font-serif-editorial text-4xl text-zinc-950 mt-2">
              {dirtyWidgets.length}
            </div>
            <div className="text-[11px] text-zinc-400 mt-2 truncate">
              {dirtyWidgets.map((w) => w.title).join(', ') || 'All widgets committed'}
            </div>
          </div>
          <div className="p-5 bg-white border border-zinc-200">
            <div className="text-[10px] uppercase tracking-[0.16em] text-zinc-400">
              Temp Draft Formulas
            </div>
            <div className="font-serif-editorial text-4xl text-zinc-950 mt-2">
              {dirtyFormulas.length}
            </div>
            <div className="text-[11px] text-zinc-400 mt-2">
              Growth +{state.tempCalculations.whatIfGrowthPct}% · Churn {state.tempCalculations.whatIfChurnPct}%
            </div>
          </div>
          <div className="p-5 bg-white border border-zinc-200">
            <div className="text-[10px] uppercase tracking-[0.16em] text-zinc-400">
              Pending Access Changes
            </div>
            <div className="font-serif-editorial text-4xl text-zinc-950 mt-2">
              {state.permissions.draftChangesCount + state.permissions.pendingInvites.length}
            </div>
            <div className="text-[11px] text-zinc-400 mt-2 capitalize">
              Scope: {state.permissions.shareScope.replace('_', ' ')}
            </div>
          </div>
        </div>

        {state.partialActions.widgetWizard?.active && (
          <div className="p-4 bg-white border border-zinc-950 flex items-center gap-3 text-xs text-zinc-900">
            <AlertCircle className="w-4 h-4 shrink-0 text-zinc-950" strokeWidth={1.4} />
            Unfinished Add Widget Wizard at Step {state.partialActions.widgetWizard.step}/3
            {state.partialActions.widgetWizard.draftTitle
              ? ` ("${state.partialActions.widgetWizard.draftTitle}")`
              : ''}
            .
          </div>
        )}

        <div className="p-6 bg-white border border-zinc-200 space-y-4">
          <div className="text-[10px] uppercase tracking-[0.18em] font-medium text-zinc-500">
            Pre-Publish Sign-Off
          </div>
          <div className="space-y-2">
            {Object.entries(state.partialActions.pendingPublishChecklist).map(([key, val]) => (
              <label
                key={key}
                className="flex items-center gap-3 p-3.5 bg-zinc-50 border border-zinc-200 text-xs text-zinc-800 cursor-pointer hover:border-zinc-950 transition"
              >
                <input
                  type="checkbox"
                  checked={val}
                  onChange={(e) =>
                    onMutate(
                      'partialActions',
                      `partialActions.pendingPublishChecklist.${key}`,
                      e.target.checked,
                      `Updated publish checklist: ${key}`
                    )
                  }
                  className="border-zinc-300 bg-white accent-zinc-950"
                />
                <span className={val ? 'text-zinc-950 font-medium' : 'text-zinc-500'}>
                  {CHECKLIST_LABELS[key] || key}
                </span>
                {val && <CheckCircle2 className="w-3.5 h-3.5 text-zinc-950 ml-auto" strokeWidth={1.5} />}
              </label>
            ))}
          </div>

          <div className="pt-2 flex items-center justify-end">
            <button
              onClick={onCommitCheckpoint}
              className="flex items-center gap-2 px-6 py-3 bg-[#0a0a0a] hover:bg-zinc-800 text-white text-[11px] tracking-[0.16em] uppercase font-medium transition cursor-pointer"
            >
              {allChecked ? 'Publish Dashboard' : 'Commit Checkpoint'}
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
