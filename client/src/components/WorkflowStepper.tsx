import React, { useState } from 'react';
import {
  Calculator,
  Check,
  ChevronDown,
  ClipboardCheck,
  Database,
  LayoutDashboard,
  Shield,
} from 'lucide-react';
import { getWorkflowCompletionPct } from '@shared/stateEngine';
import { OperationalState, WorkflowStage } from '@shared/types';

interface WorkflowStepperProps {
  state: OperationalState;
  onSelectStage: (stage: WorkflowStage) => void;
  onToggleStageItem: (stageNum: 1 | 2 | 3 | 4 | 5, itemKey: string) => void;
}

const STAGE_ICONS: Record<number, React.FC<{ className?: string }>> = {
  1: Database,
  2: LayoutDashboard,
  3: Calculator,
  4: Shield,
  5: ClipboardCheck,
};

const SHORT_TITLES: Record<number, string> = {
  1: 'Data Source',
  2: 'Canvas',
  3: 'Calculations',
  4: 'Permissions',
  5: 'Publish',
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
    <div className="h-12 border-b border-zinc-200 bg-white px-4 lg:px-8 flex items-center justify-between gap-4 shrink-0 relative z-20">
      {/* Light Editorial 5-Stage Pill Bar */}
      <div className="flex items-center gap-1 p-1 rounded-full bg-zinc-100 border border-zinc-200/80 overflow-x-auto">
        {state.workflow.stages.map((st) => {
          const isActive = st.stage === currentStage;
          const isDone = st.completedItems.length === st.totalItems.length;
          const Icon = STAGE_ICONS[st.stage] || LayoutDashboard;

          return (
            <div key={st.stage} className="relative flex items-center">
              <button
                onClick={() => onSelectStage(st)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-zinc-950 text-white font-semibold shadow-sm'
                    : isDone
                    ? 'text-zinc-900 hover:bg-zinc-200/70'
                    : 'text-zinc-500 hover:text-zinc-950 hover:bg-zinc-200/60'
                }`}
              >
                {isDone && !isActive ? (
                  <Check className="w-3.5 h-3.5 text-zinc-950" />
                ) : (
                  <Icon className="w-3.5 h-3.5" />
                )}
                <span className="whitespace-nowrap">
                  <span className="opacity-55 mr-1">{st.stage}.</span>
                  {SHORT_TITLES[st.stage]}
                </span>
              </button>

              <button
                onClick={() =>
                  setExpandedStage((prev) => (prev === st.stage ? null : st.stage))
                }
                title="Stage checklist"
                className={`p-1 rounded-full transition cursor-pointer ${
                  isActive
                    ? 'text-zinc-300 hover:text-white'
                    : 'text-zinc-400 hover:text-zinc-800'
                }`}
              >
                <ChevronDown
                  className={`w-3 h-3 transition-transform ${
                    expandedStage === st.stage ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {expandedStage === st.stage && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setExpandedStage(null)} />
                  <div className="absolute left-0 top-full mt-2 w-64 rounded-2xl bg-white border border-zinc-200 shadow-2xl p-3.5 z-50">
                    <div className="text-xs font-semibold text-zinc-950">{st.title}</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5 mb-2.5">{st.subtitle}</div>
                    <div className="space-y-1.5">
                      {st.totalItems.map((itemKey) => {
                        const checked = st.completedItems.includes(itemKey);
                        return (
                          <label
                            key={itemKey}
                            className="flex items-center gap-2 text-xs text-zinc-800 cursor-pointer hover:bg-zinc-100 px-2 py-1.5 rounded-lg"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => onToggleStageItem(st.stage, itemKey)}
                              className="rounded border-zinc-300 bg-white accent-zinc-950"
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
      </div>

      {/* Progress Bar */}
      <div className="hidden md:flex items-center gap-2.5 shrink-0">
        <span className="text-[11px] text-zinc-500 font-medium">
          Progress <span className="text-zinc-950 font-mono font-semibold ml-1">{completionPct}%</span>
        </span>
        <div className="w-24 h-1.5 rounded-full bg-zinc-200 overflow-hidden">
          <div
            className="h-full rounded-full bg-zinc-950 transition-all duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </div>
    </div>
  );
};
