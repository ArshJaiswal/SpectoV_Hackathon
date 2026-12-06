import React, { useState } from 'react';
import { Check, ChevronDown, Layers } from 'lucide-react';
import { getWorkflowCompletionPct } from '@shared/stateEngine';
import { OperationalState, WorkflowStage } from '@shared/types';

interface WorkflowStepperProps {
  state: OperationalState;
  onSelectStage: (stage: WorkflowStage) => void;
  onToggleStageItem: (stageNum: 1 | 2 | 3 | 4 | 5, itemKey: string) => void;
}

const ITEM_LABELS: Record<string, string> = {
  connect_warehouse: 'Connect Snowflake Prod',
  verify_schema: 'Verify RevOps Schema',
  set_refresh_rate: 'Configure Refresh Cadence',
  place_core_kpis: 'Place Core KPI Cards',
  arrange_grid: 'Arrange Spatial Canvas',
  configure_theme: 'Select Visual Theme',
  define_mrr_formula: 'Author MRR Formula',
  calibrate_what_if: 'Calibrate What-If Sliders',
  validate_targets: 'Validate Target Thresholds',
  configure_role_matrix: 'Configure RBAC Matrix',
  set_share_scope: 'Set Share Scope',
  review_pending_invites: 'Review Pending Invites',
  audit_unsaved_changes: 'Audit Unsaved Diffs',
  sign_off_checklist: 'Complete Sign-Off Checks',
  publish_live: 'Deploy Live Dashboard',
};

export const WorkflowStepper: React.FC<WorkflowStepperProps> = ({
  state,
  onSelectStage,
  onToggleStageItem,
}) => {
  const [expandedStage, setExpandedStage] = useState<number | null>(null);
  const completionPct = getWorkflowCompletionPct(state);
  const currentStage = state.workflow.currentStage;

  return (
    <div className="border-b border-slate-800/80 bg-slate-900/60 px-3 lg:px-5 py-2 shrink-0 relative z-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* 5 Stages */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {state.workflow.stages.map((st, idx) => {
            const isActive = st.stage === currentStage;
            const isDone = st.completedItems.length === st.totalItems.length;
            const doneCount = st.completedItems.length;
            const totalCount = st.totalItems.length;

            return (
              <React.Fragment key={st.stage}>
                <div className="relative flex items-center">
                  <button
                    onClick={() => onSelectStage(st)}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                      isActive
                        ? 'bg-indigo-600/20 border-indigo-500/60 text-indigo-100 shadow-sm shadow-indigo-500/15'
                        : isDone
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200 hover:bg-emerald-500/15'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                        isDone
                          ? 'bg-emerald-500 text-slate-950'
                          : isActive
                          ? 'bg-indigo-500 text-white'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {isDone ? <Check className="w-3 h-3 stroke-[3]" /> : st.stage}
                    </span>
                    <span className="whitespace-nowrap hidden md:inline">{st.title}</span>
                    <span className="whitespace-nowrap md:hidden">Stage {st.stage}</span>
                    <span className="text-[10px] font-mono opacity-75">
                      {doneCount}/{totalCount}
                    </span>
                  </button>

                  <button
                    onClick={() =>
                      setExpandedStage((prev) => (prev === st.stage ? null : st.stage))
                    }
                    title={`Toggle Stage ${st.stage} sub-tasks`}
                    className="ml-0.5 p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        expandedStage === st.stage ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {expandedStage === st.stage && (
                    <div className="absolute left-0 top-full mt-2 w-64 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-3 z-50">
                      <div className="text-xs font-semibold text-white mb-0.5">{st.title}</div>
                      <div className="text-[11px] text-slate-400 mb-2.5">{st.subtitle}</div>
                      <div className="space-y-1.5">
                        {st.totalItems.map((itemKey) => {
                          const checked = st.completedItems.includes(itemKey);
                          return (
                            <label
                              key={itemKey}
                              className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer hover:bg-slate-800/70 px-2 py-1 rounded-md"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => onToggleStageItem(st.stage, itemKey)}
                                className="rounded border-slate-600 bg-slate-950 text-indigo-500 focus:ring-indigo-500"
                              />
                              <span className={checked ? 'line-through text-slate-400' : ''}>
                                {ITEM_LABELS[itemKey] || itemKey}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {idx < state.workflow.stages.length - 1 && (
                  <div className="w-3 h-px bg-slate-800 hidden sm:block shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Overall Workflow Progress Pill */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-300">
            <Layers className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline text-slate-400">Workflow</span>
            <span className="font-mono font-semibold text-indigo-300">{completionPct}%</span>
          </div>
          <div className="w-24 h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
