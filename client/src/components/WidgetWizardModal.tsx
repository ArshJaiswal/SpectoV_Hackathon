import React from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from 'lucide-react';
import { DashboardWidget, StateCategory, WidgetWizardDraft } from '@shared/types';

interface WidgetWizardModalProps {
  wizard: WidgetWizardDraft;
  deviceLabel: string;
  onMutate: (category: StateCategory, path: string, value: unknown, description: string) => void;
  onComplete: (newWidget: DashboardWidget) => void;
  onClose: () => void;
}

export const WidgetWizardModal: React.FC<WidgetWizardModalProps> = ({
  wizard,
  deviceLabel,
  onMutate,
  onComplete,
  onClose,
}) => {
  if (!wizard.active) return null;

  const updateField = <K extends keyof WidgetWizardDraft>(field: K, value: WidgetWizardDraft[K]) => {
    onMutate(
      'partialActions',
      `partialActions.widgetWizard.${field}`,
      value,
      `Updated Widget Wizard (${String(field)})`
    );
  };

  const handleFinish = () => {
    const id = `w_${Date.now().toString(36)}`;
    const widget: DashboardWidget = {
      id,
      title: wizard.draftTitle.trim() || 'Custom Synced KPI',
      type: wizard.draftType,
      x: 80 + Math.round(Math.random() * 140),
      y: 120 + Math.round(Math.random() * 120),
      w: 300,
      h: 185,
      accentColor: '#06b6d4',
      config: {
        metric: wizard.draftMetric.trim() || 'Net Revenue',
        aggregation: wizard.draftAggregation,
        targetValue: Number(wizard.draftTarget) || 120000,
        unit: '$',
        formulaExpr: wizard.draftFormula.trim() || 'mrr * (1 + growth / 100)',
      },
      dirty: true,
      updatedAt: Date.now(),
      updatedByDevice: deviceLabel,
    };
    onComplete(widget);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-indigo-500/40 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              Add Widget Wizard — Step {wizard.step} of 3
            </div>
            <div className="text-[11px] text-amber-300/90 mt-0.5">
              Partially completed action — every keystroke persists across crashes & devices
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
            title="Pause & keep wizard state saved"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Step indicators */}
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition ${
                  s <= wizard.step ? 'bg-indigo-500' : 'bg-slate-800'
                }`}
              />
            ))}
          </div>

          {wizard.step === 1 && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Widget Title</label>
                <input
                  type="text"
                  value={wizard.draftTitle}
                  onChange={(e) => updateField('draftTitle', e.target.value)}
                  placeholder="e.g. Expansion ARR Forecast"
                  className="w-full bg-slate-950 border border-slate-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Visualization Type</label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'kpi', label: 'KPI Metric Card' },
                      { id: 'line_chart', label: 'Line Chart' },
                      { id: 'bar_chart', label: 'Bar Chart' },
                      { id: 'funnel', label: 'Conversion Funnel' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => updateField('draftType', t.id)}
                      className={`p-2.5 rounded-xl border text-xs font-medium text-left cursor-pointer ${
                        wizard.draftType === t.id
                          ? 'bg-indigo-600/25 border-indigo-500 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {wizard.step === 2 && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Source Metric Name</label>
                <input
                  type="text"
                  value={wizard.draftMetric}
                  onChange={(e) => updateField('draftMetric', e.target.value)}
                  placeholder="e.g. Net Expansion MRR"
                  className="w-full bg-slate-950 border border-slate-700 focus:border-indigo-500 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Aggregation</label>
                  <select
                    value={wizard.draftAggregation}
                    onChange={(e) =>
                      updateField(
                        'draftAggregation',
                        e.target.value as WidgetWizardDraft['draftAggregation']
                      )
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200"
                  >
                    <option value="sum">SUM</option>
                    <option value="avg">AVG</option>
                    <option value="growth">GROWTH %</option>
                    <option value="p95">P95</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Target Value ($)</label>
                  <input
                    type="number"
                    value={wizard.draftTarget}
                    onChange={(e) => updateField('draftTarget', e.target.value)}
                    placeholder="150000"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>
            </div>
          )}

          {wizard.step === 3 && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Live Formula Expression (optional)
                </label>
                <textarea
                  rows={3}
                  value={wizard.draftFormula}
                  onChange={(e) => updateField('draftFormula', e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 focus:border-cyan-500 rounded-xl p-3 text-xs font-mono text-cyan-200 outline-none"
                />
              </div>
              <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-300 space-y-1">
                <div>
                  <span className="text-slate-400">Title:</span>{' '}
                  <strong className="text-white">{wizard.draftTitle || 'Custom Synced KPI'}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Metric:</span>{' '}
                  {wizard.draftMetric || 'Net Revenue'} ({wizard.draftAggregation.toUpperCase()})
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              if (wizard.step > 1) {
                updateField('step', (wizard.step - 1) as 1 | 2 | 3);
              } else {
                onMutate(
                  'partialActions',
                  'partialActions.widgetWizard',
                  null,
                  'Discarded Widget Wizard draft'
                );
              }
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {wizard.step === 1 ? 'Discard' : 'Back'}
          </button>

          {wizard.step < 3 ? (
            <button
              type="button"
              onClick={() => updateField('step', (wizard.step + 1) as 1 | 2 | 3)}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
            >
              Next Step
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Place Widget on Canvas
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
