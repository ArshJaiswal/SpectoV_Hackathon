import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { getWorkflowCompletionPct } from '@shared/stateEngine';
import { OperationalState, WorkflowStage } from '@shared/types';

interface WorkflowStepperProps {
  state: OperationalState;
  onSelectStage: (stage: WorkflowStage) => void;
  onToggleStageItem: (stageNum: 1 | 2 | 3 | 4 | 5, itemKey: string) => void;
}

const SHORT_TITLES: Record<number, string> = {
  1: 'DATA SOURCE',
  2: 'CANVAS',
  3: 'CALCULATIONS',
  4: 'PERMISSIONS',
  5: 'PUBLISH',
};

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
    <div className="h-11 border-b border-zinc-200 bg-white px-4 lg:px-10 flex items-center justify-between gap-4 shrink-0 relative z-20">
      {/* Editorial Uppercase Navigation Links */}
      <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto h-full">
        {state.workflow.stages.map((st) => {
          const isActive = st.stage === currentStage;
          const isDone = st.completedItems.length === st.totalItems.length;

          return (
            <div key={st.stage} className="relative flex items-center h-full">
              <button
                onClick={() => onSelectStage(st)}
                className={`h-full flex items-center gap-1.5 text-[11px] tracking-[0.16em] uppercase transition cursor-pointer border-b-2 ${
                  isActive
                    ? 'border-zinc-950 text-zinc-950 font-medium'
                    : isDone
                    ? 'border-transparent text-zinc-700 hover:text-zinc-950'
                    : 'border-transparent text-zinc-400 hover:text-zinc-900'
                }`}
              >
                <span className="whitespace-nowrap">{SHORT_TITLES[st.stage]}</span>
              </button>

              <button
                onClick={() =>
                  setExpandedStage((prev) => (prev === st.stage ? null : st.stage))
                }
                title="Stage checklist"
                className="ml-1 p-1 text-zinc-400 hover:text-zinc-950 cursor-pointer"
              >
                <ChevronDown
                  strokeWidth={1.4}
                  className={`w-3 h-3 transition-transform ${
                    expandedStage === st.stage ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {expandedStage === st.stage && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setExpandedStage(null)} />
                  <div className="absolute left-0 top-full mt-0.5 w-64 bg-white border border-zinc-200 shadow-2xl p-4 z-50">
                    <div className="text-[10px] tracking-[0.18em] uppercase text-zinc-400 mb-0.5">
                      Stage 0{st.stage}
                    </div>
                    <div className="text-xs font-semibold text-zinc-950">{st.title}</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5 mb-3">{st.subtitle}</div>
                    <div className="space-y-1.5">
                      {st.totalItems.map((itemKey) => {
                        const checked = st.completedItems.includes(itemKey);
                        return (
                          <label
                            key={itemKey}
                            className="flex items-center gap-2 text-xs text-zinc-800 cursor-pointer hover:bg-zinc-50 px-2 py-1.5"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => onToggleStageItem(st.stage, itemKey)}
                              className="border-zinc-300 bg-white accent-zinc-950"
                            />
                            <span className={checked ? 'line-through text-zinc-400' : ''}>
                              {ITEM_LABELS[itemKey] || itemKey}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </nav>

      {/* Minimalist Progress Indicator */}
      <div className="hidden md:flex items-center gap-3 shrink-0">
        <span className="text-[10px] tracking-[0.16em] uppercase text-zinc-400">
          Completion <span className="text-zinc-950 font-mono ml-1">{completionPct}%</span>
        </span>
        <div className="w-20 h-[2px] bg-zinc-200 overflow-hidden">
          <div
            className="h-full bg-zinc-950 transition-all duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </div>
    </div>
  );
};
