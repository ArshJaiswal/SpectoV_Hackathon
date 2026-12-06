import React from 'react';
import { Calculator, FileText, Plus, Sliders, Sparkles } from 'lucide-react';
import { evaluateFormula } from '@shared/stateEngine';
import { DraftFormula, OperationalState, StateCategory } from '@shared/types';

interface CalculationsLabProps {
  state: OperationalState;
  onMutate: (category: StateCategory, path: string, value: unknown, description: string) => void;
}

export const CalculationsLab: React.FC<CalculationsLabProps> = ({ state, onMutate }) => {
  const { whatIfGrowthPct, whatIfChurnPct, whatIfBudgetMultiplier, draftFormulas, scratchpadNotes } =
    state.tempCalculations;

  const addDraftFormula = () => {
    const id = `f_${Date.now().toString(36)}`;
    const formula: DraftFormula = {
      id,
      name: 'New Custom KPI',
      expression: 'mrr * (1 + growth / 100)',
      previewResult: 161880,
      unit: '$',
      dirty: true,
    };
    onMutate(
      'tempCalculations',
      `tempCalculations.draftFormulas.${id}`,
      formula,
      'Created temporary KPI formula'
    );
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-6 bg-slate-950">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Calculator className="w-5 h-5 text-cyan-400" />
              Temporary Calculations & What-If Sandbox
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Uncommitted scenario sliders, live formula drafts, and analyst notes — synced across devices without overwriting saved production schemas.
            </p>
          </div>
          <button
            onClick={addDraftFormula}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Draft Formula
          </button>
        </div>

        {/* Interactive What-If Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                Projected Growth Rate
              </span>
              <span className="font-mono font-bold text-indigo-300">+{whatIfGrowthPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={1}
              value={whatIfGrowthPct}
              onChange={(e) =>
                onMutate(
                  'tempCalculations',
                  'tempCalculations.whatIfGrowthPct',
                  Number(e.target.value),
                  `Adjusted what-if growth to ${e.target.value}%`
                )
              }
              className="w-full accent-indigo-500"
            />
            <div className="text-[11px] text-slate-500">Feeds live MRR & Funnel projections</div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-rose-400" />
                Monthly Churn Assumption
              </span>
              <span className="font-mono font-bold text-rose-300">{whatIfChurnPct}%</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={12}
              step={0.1}
              value={whatIfChurnPct}
              onChange={(e) =>
                onMutate(
                  'tempCalculations',
                  'tempCalculations.whatIfChurnPct',
                  Number(e.target.value),
                  `Adjusted what-if churn to ${e.target.value}%`
                )
              }
              className="w-full accent-rose-500"
            />
            <div className="text-[11px] text-slate-500">Updates Retention & LTV curves</div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                Marketing Budget Multiplier
              </span>
              <span className="font-mono font-bold text-emerald-300">x{whatIfBudgetMultiplier}</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.5}
              step={0.05}
              value={whatIfBudgetMultiplier}
              onChange={(e) =>
                onMutate(
                  'tempCalculations',
                  'tempCalculations.whatIfBudgetMultiplier',
                  Number(e.target.value),
                  `Adjusted budget multiplier to x${e.target.value}`
                )
              }
              className="w-full accent-emerald-500"
            />
            <div className="text-[11px] text-slate-500">Scales Regional ARR & Pipeline</div>
          </div>
        </div>

        {/* Draft Formulas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.values(draftFormulas).map((f) => {
            const evalResult = evaluateFormula(f.expression, state);
            return (
              <div
                key={f.id}
                className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={f.name}
                    onChange={(e) =>
                      onMutate(
                        'tempCalculations',
                        `tempCalculations.draftFormulas.${f.id}.name`,
                        e.target.value,
                        `Renamed formula to "${e.target.value}"`
                      )
                    }
                    className="bg-transparent border-b border-transparent focus:border-indigo-500 text-sm font-semibold text-white outline-none flex-1"
                  />
                  {f.dirty && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      TEMP DRAFT
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Expression</label>
                  <input
                    type="text"
                    value={f.expression}
                    onChange={(e) =>
                      onMutate(
                        'tempCalculations',
                        `tempCalculations.draftFormulas.${f.id}.expression`,
                        e.target.value,
                        `Edited formula "${f.name}"`
                      )
                    }
                    className="w-full bg-slate-950 border border-slate-800 focus:border-cyan-500 rounded-lg px-3 py-2 text-xs font-mono text-cyan-200 outline-none"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="text-[11px] text-slate-400">
                    Vars: <code>growth</code>, <code>churn</code>, <code>budget</code>, <code>mrr</code>
                  </div>
                  {evalResult.ok ? (
                    <div className="flex items-center gap-1.5 text-sm font-bold text-emerald-300 font-mono">
                      <Sparkles className="w-3.5 h-3.5" />
                      {f.unit === '$' ? `$${evalResult.value.toLocaleString()}` : `${evalResult.value}${f.unit}`}
                    </div>
                  ) : (
                    <div className="text-xs text-rose-400">{evalResult.error}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Analyst Scratchpad */}
        <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <FileText className="w-4 h-4 text-amber-400" />
            Temporary Analyst Scratchpad
          </div>
          <textarea
            rows={4}
            value={scratchpadNotes}
            onChange={(e) =>
              onMutate(
                'tempCalculations',
                'tempCalculations.scratchpadNotes',
                e.target.value,
                'Updated temporary calculation notes'
              )
            }
            placeholder="Write temporary assumptions, formula notes, or stakeholder review reminders..."
            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl p-3 text-xs text-slate-200 outline-none"
          />
        </div>
      </div>
    </div>
  );
};
