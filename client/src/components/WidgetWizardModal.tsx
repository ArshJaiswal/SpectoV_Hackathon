import React from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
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
      w: 320,
      h: 190,
      accentColor: '#2563EB',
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
    <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-blue-600 font-semibold">
              Partial Action · Step 0{wizard.step} / 03
            </div>
            <div className="font-serif-editorial text-2xl text-slate-900 mt-0.5">
              Configure new widget
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1 rounded-full transition ${
                  s <= wizard.step ? 'bg-blue-600' : 'bg-slate-200'
                }`}
              />
            ))}
          </div>

          {wizard.step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                  Widget Title
                </label>
                <input
                  type="text"
                  value={wizard.draftTitle}
                  onChange={(e) => updateField('draftTitle', e.target.value)}
                  placeholder="e.g. Expansion ARR Forecast"
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none placeholder:text-slate-400"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                  Visualization Type
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'kpi', label: 'KPI Card' },
                      { id: 'line_chart', label: 'Line Chart' },
                      { id: 'bar_chart', label: 'Bar Chart' },
                      { id: 'funnel', label: 'Funnel' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => updateField('draftType', t.id)}
                      className={`p-3 rounded-lg border text-[11px] tracking-[0.1em] uppercase font-medium text-left cursor-pointer transition ${
                        wizard.draftType === t.id
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-blue-400'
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
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                  Metric Name
                </label>
                <input
                  type="text"
                  value={wizard.draftMetric}
                  onChange={(e) => updateField('draftMetric', e.target.value)}
                  placeholder="e.g. Net Expansion MRR"
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white px-3.5 py-2.5 text-xs text-slate-900 outline-none placeholder:text-slate-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                    Aggregation
                  </label>
                  <select
                    value={wizard.draftAggregation}
                    onChange={(e) =>
                      updateField(
                        'draftAggregation',
                        e.target.value as WidgetWizardDraft['draftAggregation']
                      )
                    }
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs text-slate-900 outline-none"
                  >
                    <option value="sum">SUM</option>
                    <option value="avg">AVG</option>
                    <option value="growth">GROWTH %</option>
                    <option value="p95">P95</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                    Target Value ($)
                  </label>
                  <input
                    type="number"
                    value={wizard.draftTarget}
                    onChange={(e) => updateField('draftTarget', e.target.value)}
                    placeholder="150000"
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs text-slate-900 outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {wizard.step === 3 && (
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                  Formula Expression
                </label>
                <textarea
                  rows={3}
                  value={wizard.draftFormula}
                  onChange={(e) => updateField('draftFormula', e.target.value)}
                  className="w-full rounded-lg bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white p-3 text-xs font-mono text-slate-900 outline-none"
                />
              </div>
              <div className="p-3.5 rounded-lg bg-blue-50/60 border border-blue-200 text-xs text-slate-700 space-y-1">
                <div>
                  <span className="text-slate-400">Title:</span>{' '}
                  <strong className="text-slate-900">{wizard.draftTitle || 'Custom Synced KPI'}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Metric:</span>{' '}
                  {wizard.draftMetric || 'Net Revenue'} ({wizard.draftAggregation.toUpperCase()})
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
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
            className="flex items-center gap-1.5 px-3 py-2 text-[11px] uppercase tracking-[0.14em] text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            {wizard.step === 1 ? 'Discard' : 'Back'}
          </button>

          {wizard.step < 3 ? (
            <button
              type="button"
              onClick={() => updateField('step', (wizard.step + 1) as 1 | 2 | 3)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] uppercase tracking-[0.14em] font-semibold cursor-pointer"
            >
              Next
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.6} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] uppercase tracking-[0.14em] font-semibold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" strokeWidth={1.8} />
              Create Widget
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
