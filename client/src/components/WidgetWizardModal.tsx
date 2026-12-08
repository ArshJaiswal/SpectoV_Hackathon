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
      w: 320,
      h: 190,
      accentColor: '#09090b',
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
    <div className="fixed inset-0 z-50 bg-zinc-950/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white border border-zinc-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-zinc-950 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-zinc-950" />
              Add Widget — Step {wizard.step} of 3
            </div>
            <div className="text-[11px] text-zinc-500 mt-0.5">
              Unfinished form state persists across crashes and devices
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-400 hover:text-zinc-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1 rounded-full transition ${
                  s <= wizard.step ? 'bg-zinc-950' : 'bg-zinc-200'
                }`}
              />
            ))}
          </div>

          {wizard.step === 1 && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">Widget Title</label>
                <input
                  type="text"
                  value={wizard.draftTitle}
                  onChange={(e) => updateField('draftTitle', e.target.value)}
                  placeholder="e.g. Expansion ARR Forecast"
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 focus:bg-white rounded-xl px-3 py-2 text-xs text-zinc-950 outline-none placeholder:text-zinc-400"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">Visualization Type</label>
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
                      className={`p-2.5 rounded-xl border text-xs font-medium text-left cursor-pointer transition ${
                        wizard.draftType === t.id
                          ? 'bg-zinc-950 text-white border-zinc-950 font-semibold'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-700 hover:border-zinc-400'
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
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">Metric Name</label>
                <input
                  type="text"
                  value={wizard.draftMetric}
                  onChange={(e) => updateField('draftMetric', e.target.value)}
                  placeholder="e.g. Net Expansion MRR"
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 focus:bg-white rounded-xl px-3 py-2 text-xs text-zinc-950 outline-none placeholder:text-zinc-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Aggregation</label>
                  <select
                    value={wizard.draftAggregation}
                    onChange={(e) =>
                      updateField(
                        'draftAggregation',
                        e.target.value as WidgetWizardDraft['draftAggregation']
                      )
                    }
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-900 outline-none"
                  >
                    <option value="sum">SUM</option>
                    <option value="avg">AVG</option>
                    <option value="growth">GROWTH %</option>
                    <option value="p95">P95</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1.5">Target Value ($)</label>
                  <input
                    type="number"
                    value={wizard.draftTarget}
                    onChange={(e) => updateField('draftTarget', e.target.value)}
                    placeholder="150000"
                    className="w-full bg-zinc-50 border border-zinc-200 rounded-xl px-3 py-2 text-xs text-zinc-950 outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {wizard.step === 3 && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">Formula Expression</label>
                <textarea
                  rows={3}
                  value={wizard.draftFormula}
                  onChange={(e) => updateField('draftFormula', e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 focus:bg-white rounded-xl p-3 text-xs font-mono text-zinc-900 outline-none"
                />
              </div>
              <div className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-700 space-y-1">
                <div>
                  <span className="text-zinc-400">Title:</span>{' '}
                  <strong className="text-zinc-950">{wizard.draftTitle || 'Custom Synced KPI'}</strong>
                </div>
                <div>
                  <span className="text-zinc-400">Metric:</span>{' '}
                  {wizard.draftMetric || 'Net Revenue'} ({wizard.draftAggregation.toUpperCase()})
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-zinc-200 bg-zinc-50 flex items-center justify-between">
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
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs text-zinc-500 hover:text-zinc-950 hover:bg-zinc-200/70 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {wizard.step === 1 ? 'Discard' : 'Back'}
          </button>

          {wizard.step < 3 ? (
            <button
              type="button"
              onClick={() => updateField('step', (wizard.step + 1) as 1 | 2 | 3)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
            >
              Next
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              Create Widget
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
