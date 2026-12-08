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
    <div className="flex-1 overflow-y-auto p-6 lg:p-8 bg-[#fafafa]">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-zinc-950 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-zinc-950" />
              Temporary Calculations &amp; What-If Sandbox
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Uncommitted scenario sliders, live formula drafts, and analyst notes — synced across devices without mutating saved data.
            </p>
          </div>
          <button
            onClick={addDraftFormula}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer transition shadow-sm"
          >
            <Plus className="w-4 h-4" />
            New Formula
          </button>
        </div>

        {/* What-If Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-700 font-medium flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                Projected Growth
              </span>
              <span className="font-mono font-bold text-zinc-950">+{whatIfGrowthPct}%</span>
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
              className="w-full accent-zinc-950"
            />
            <div className="text-[11px] text-zinc-400">Feeds live MRR &amp; Funnel projections</div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-700 font-medium flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                Monthly Churn
              </span>
              <span className="font-mono font-bold text-zinc-950">{whatIfChurnPct}%</span>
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
              className="w-full accent-zinc-950"
            />
            <div className="text-[11px] text-zinc-400">Updates Retention &amp; LTV curves</div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-700 font-medium flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                Budget Multiplier
              </span>
              <span className="font-mono font-bold text-zinc-950">x{whatIfBudgetMultiplier}</span>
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
              className="w-full accent-zinc-950"
            />
            <div className="text-[11px] text-zinc-400">Scales Regional ARR &amp; Pipeline</div>
          </div>
        </div>

        {/* Draft Formulas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.values(draftFormulas).map((f) => {
            const evalResult = evaluateFormula(f.expression, state);
            return (
              <div
                key={f.id}
                className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-3"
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
                    className="bg-transparent border-b border-transparent focus:border-zinc-950 text-sm font-semibold text-zinc-950 outline-none flex-1"
                  />
                  {f.dirty && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-zinc-100 text-zinc-700 border border-zinc-200">
                      Draft
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">Expression</label>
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
                    className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 focus:bg-white rounded-xl px-3 py-2 text-xs font-mono text-zinc-900 outline-none"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="text-[11px] text-zinc-400">
                    Vars: <code>growth</code>, <code>churn</code>, <code>budget</code>, <code>mrr</code>
                  </div>
                  {evalResult.ok ? (
                    <div className="flex items-center gap-1.5 text-sm font-bold text-zinc-950 font-mono">
                      <Sparkles className="w-3.5 h-3.5 text-zinc-500" />
                      {f.unit === '$' ? `$${evalResult.value.toLocaleString()}` : `${evalResult.value}${f.unit}`}
                    </div>
                  ) : (
                    <div className="text-xs text-zinc-500">{evalResult.error}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Analyst Scratchpad */}
        <div className="p-5 rounded-2xl bg-white border border-zinc-200 shadow-sm space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
            <FileText className="w-4 h-4 text-zinc-500" />
            Analyst Scratchpad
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
            placeholder="Write temporary assumptions, formula notes, or review reminders..."
            className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 focus:bg-white rounded-xl p-3 text-xs text-zinc-900 outline-none placeholder:text-zinc-400"
          />
        </div>
      </div>
    </div>
  );
};
