import React from 'react';
import { CheckCircle2, ClipboardCheck, Rocket, AlertCircle } from 'lucide-react';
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
    <div className="flex-1 overflow-y-auto p-6 lg:p-8 bg-[#060913]">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-indigo-400" />
              Final Review & Publish (Stage 5)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Audit all uncommitted edits, temporary formulas, and partial actions before deploying live.
            </p>
          </div>
          <div className="text-xs font-mono px-3 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
            Workflow {completionPct}% Complete
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
            <div className="text-xs text-slate-400">Unsaved Widget Edits</div>
            <div className="text-2xl font-bold text-amber-300 mt-1">{dirtyWidgets.length}</div>
            <div className="text-[11px] text-slate-500 mt-1">
              {dirtyWidgets.map((w) => w.title).join(', ') || 'All widgets committed'}
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
            <div className="text-xs text-slate-400">Temp Draft Formulas</div>
            <div className="text-2xl font-bold text-cyan-300 mt-1">{dirtyFormulas.length}</div>
            <div className="text-[11px] text-slate-500 mt-1">
              Growth +{state.tempCalculations.whatIfGrowthPct}% · Churn {state.tempCalculations.whatIfChurnPct}%
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
            <div className="text-xs text-slate-400">Pending Access Changes</div>
            <div className="text-2xl font-bold text-emerald-300 mt-1">
              {state.permissions.draftChangesCount + state.permissions.pendingInvites.length}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Scope: {state.permissions.shareScope}
            </div>
          </div>
        </div>

        {state.partialActions.widgetWizard?.active && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/40 flex items-center gap-3 text-xs text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            You still have an unfinished Add Widget Wizard at Step {state.partialActions.widgetWizard.step}/3
            {state.partialActions.widgetWizard.draftTitle
              ? ` ("${state.partialActions.widgetWizard.draftTitle}")`
              : ''}
            .
          </div>
        )}

        {/* Sign-off Checklist */}
        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-slate-200">Pre-Publish Sign-Off Checklist</div>
          <div className="space-y-2">
            {Object.entries(state.partialActions.pendingPublishChecklist).map(([key, val]) => (
              <label
                key={key}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-200 cursor-pointer hover:border-slate-700"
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
                  className="rounded border-slate-600 bg-slate-950 text-emerald-500 focus:ring-emerald-500"
                />
                <span className={val ? 'text-emerald-300 font-medium' : ''}>
                  {CHECKLIST_LABELS[key] || key}
                </span>
                {val && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 ml-auto" />}
              </label>
            ))}
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              onClick={onCommitCheckpoint}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                allChecked
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-500/25'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white'
              }`}
            >
              <Rocket className="w-4 h-4" />
              {allChecked ? 'Publish Dashboard & Commit All State' : 'Commit Checkpoint Snapshot'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
