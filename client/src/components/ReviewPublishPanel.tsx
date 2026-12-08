import React from 'react';
import { AlertCircle, CheckCircle2, ClipboardCheck, Rocket } from 'lucide-react';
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
    <div className="flex-1 overflow-y-auto p-6 lg:p-8 bg-[#fafafa]">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-zinc-950 flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-zinc-950" />
              Final Review &amp; Publish
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Audit all uncommitted edits, temporary formulas, and partial actions before deploying live.
            </p>
          </div>
          <div className="text-xs font-mono px-3 py-1 rounded-full bg-white text-zinc-950 border border-zinc-200 shadow-sm">
            Workflow {completionPct}%
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-sm">
            <div className="text-xs text-zinc-500">Unsaved Widget Edits</div>
            <div className="text-3xl font-bold text-zinc-950 mt-1.5">{dirtyWidgets.length}</div>
            <div className="text-[11px] text-zinc-400 mt-1.5 truncate">
              {dirtyWidgets.map((w) => w.title).join(', ') || 'All widgets committed'}
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-sm">
            <div className="text-xs text-zinc-500">Temp Draft Formulas</div>
            <div className="text-3xl font-bold text-zinc-950 mt-1.5">{dirtyFormulas.length}</div>
            <div className="text-[11px] text-zinc-400 mt-1.5">
              Growth +{state.tempCalculations.whatIfGrowthPct}% · Churn {state.tempCalculations.whatIfChurnPct}%
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-sm">
            <div className="text-xs text-zinc-500">Pending Access Changes</div>
            <div className="text-3xl font-bold text-zinc-950 mt-1.5">
              {state.permissions.draftChangesCount + state.permissions.pendingInvites.length}
            </div>
            <div className="text-[11px] text-zinc-400 mt-1.5 capitalize">
              Scope: {state.permissions.shareScope.replace('_', ' ')}
            </div>
          </div>
        </div>

        {state.partialActions.widgetWizard?.active && (
          <div className="p-4 rounded-2xl bg-white border border-zinc-950 flex items-center gap-3 text-xs text-zinc-900 shadow-sm">
            <AlertCircle className="w-4 h-4 shrink-0 text-zinc-950" />
            Unfinished Add Widget Wizard at Step {state.partialActions.widgetWizard.step}/3
            {state.partialActions.widgetWizard.draftTitle
              ? ` ("${state.partialActions.widgetWizard.draftTitle}")`
              : ''}
            .
          </div>
        )}

        <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-3">
          <div className="text-xs font-semibold text-zinc-950">Pre-Publish Sign-Off</div>
          <div className="space-y-2">
            {Object.entries(state.partialActions.pendingPublishChecklist).map(([key, val]) => (
              <label
                key={key}
                className="flex items-center gap-3 p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-800 cursor-pointer hover:border-zinc-400"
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
                  className="rounded border-zinc-300 bg-white accent-zinc-950"
                />
                <span className={val ? 'text-zinc-950 font-medium' : 'text-zinc-500'}>
                  {CHECKLIST_LABELS[key] || key}
                </span>
                {val && <CheckCircle2 className="w-3.5 h-3.5 text-zinc-950 ml-auto" />}
              </label>
            ))}
          </div>

          <div className="pt-2 flex items-center justify-end">
            <button
              onClick={onCommitCheckpoint}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold transition cursor-pointer shadow-sm"
            >
              <Rocket className="w-4 h-4" />
              {allChecked ? 'Publish Dashboard & Commit State' : 'Commit Checkpoint Snapshot'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
