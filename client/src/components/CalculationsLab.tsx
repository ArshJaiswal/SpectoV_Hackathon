import React from 'react';
import { ArrowRight, FileText, Plus, Sliders, Sparkles } from 'lucide-react';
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
    <div className="flex-1 overflow-y-auto p-6 lg:p-10 bg-[#F5F7FB]">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-blue-600 font-semibold mb-1.5">
              Stage 03 · Live Sandbox
            </div>
            <h2 className="font-serif-editorial text-4xl font-normal text-slate-900 leading-tight">
              Calculate what <span className="italic text-blue-600">matters.</span>
            </h2>
            <p className="text-xs text-slate-500 mt-2 max-w-xl">
              Uncommitted scenario sliders, live formula drafts, and analyst notes — synced across devices without mutating saved production schemas.
            </p>
          </div>
          <button
            onClick={addDraftFormula}
            className="flex items-center gap-2 px-5 py-3 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-[11px] font-semibold tracking-[0.16em] uppercase cursor-pointer transition shadow-md shadow-blue-600/20"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
            New Formula
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.8} />
          </button>
        </div>

        {/* Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[10px] uppercase tracking-[0.14em] text-blue-600 font-semibold flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" strokeWidth={1.6} />
                Projected Growth
              </span>
              <span className="font-serif-editorial text-2xl font-medium text-blue-600">
                +{whatIfGrowthPct}%
              </span>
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
              className="w-full accent-blue-600"
            />
            <div className="text-[11px] text-slate-400">Feeds live MRR &amp; Funnel projections</div>
          </div>

          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[10px] uppercase tracking-[0.14em] text-orange-600 font-semibold flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" strokeWidth={1.6} />
                Monthly Churn
              </span>
              <span className="font-serif-editorial text-2xl font-medium text-orange-600">
                {whatIfChurnPct}%
              </span>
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
              className="w-full accent-orange-500"
            />
            <div className="text-[11px] text-slate-400">Updates Retention &amp; LTV curves</div>
          </div>

          <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[10px] uppercase tracking-[0.14em] text-violet-600 font-semibold flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" strokeWidth={1.6} />
                Budget Multiplier
              </span>
              <span className="font-serif-editorial text-2xl font-medium text-violet-600">
                x{whatIfBudgetMultiplier}
              </span>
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
              className="w-full accent-violet-600"
            />
            <div className="text-[11px] text-slate-400">Scales Regional ARR &amp; Pipeline</div>
          </div>
        </div>

        {/* Draft Formulas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {Object.values(draftFormulas).map((f) => {
            const evalResult = evaluateFormula(f.expression, state);
            return (
              <div
                key={f.id}
                className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3"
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
                    className="bg-transparent border-b border-transparent focus:border-blue-500 text-sm font-semibold text-slate-900 outline-none flex-1"
                  />
                  {f.dirty && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-[0.12em] bg-amber-50 text-amber-700 border border-amber-200">
                      Draft
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-400 mb-1.5">
                    Expression
                  </label>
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
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white px-3 py-2 text-xs font-mono text-slate-900 outline-none"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="text-[11px] text-slate-400">
                    Vars: <code>growth</code>, <code>churn</code>, <code>budget</code>, <code>mrr</code>
                  </div>
                  {evalResult.ok ? (
                    <div className="flex items-center gap-1.5 font-serif-editorial text-2xl font-medium text-emerald-600">
                      <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} />
                      {f.unit === '$' ? `$${evalResult.value.toLocaleString()}` : `${evalResult.value}${f.unit}`}
                    </div>
                  ) : (
                    <div className="text-xs text-rose-500">{evalResult.error}</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Analyst Scratchpad */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-2.5">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] font-semibold text-slate-500">
            <FileText className="w-3.5 h-3.5 text-blue-600" strokeWidth={1.5} />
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
            className="w-full rounded-lg bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white p-3 text-xs text-slate-900 outline-none placeholder:text-slate-400"
          />
        </div>
      </div>
    </div>
  );
};
