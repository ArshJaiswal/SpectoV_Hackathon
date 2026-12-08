import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Database,
  Palette,
  Plus,
  Search,
  SlidersHorizontal,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { evaluateFormula } from '@shared/stateEngine';
import { DashboardWidget, OperationalState, StateCategory } from '@shared/types';

interface DashboardCanvasProps {
  state: OperationalState;
  onMutate: (category: StateCategory, path: string, value: unknown, description: string) => void;
  onOpenWizard: () => void;
}

const THEME_SURFACE: Record<OperationalState['unsavedWork']['dashboardTheme'], string> = {
  midnight:
    'radial-gradient(circle at 18% 18%, rgba(37, 99, 235, 0.08), transparent 48%), radial-gradient(circle at 82% 80%, rgba(124, 58, 237, 0.07), transparent 50%)',
  emerald:
    'radial-gradient(circle at 20% 20%, rgba(16, 185, 129, 0.09), transparent 48%), radial-gradient(circle at 80% 75%, rgba(14, 165, 233, 0.07), transparent 50%)',
  amber:
    'radial-gradient(circle at 22% 20%, rgba(249, 115, 22, 0.09), transparent 48%), radial-gradient(circle at 80% 80%, rgba(245, 158, 11, 0.07), transparent 50%)',
};

function formatMetricVal(val: number, unit: string): string {
  if (unit === '$') {
    if (Math.abs(val) >= 1000) return `$${(val / 1000).toFixed(1)}k`;
    return `$${val.toFixed(0)}`;
  }
  if (unit === '%') return `${val.toFixed(1)}%`;
  return `${val.toLocaleString()}${unit ? ` ${unit}` : ''}`;
}

export const DashboardCanvas: React.FC<DashboardCanvasProps> = ({
  state,
  onMutate,
  onOpenWizard,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const dragOriginRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    currentX: number;
    currentY: number;
  } | null>(null);
  const [localDragPos, setLocalDragPos] = useState<{ id: string; x: number; y: number } | null>(null);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (Math.abs(el.scrollTop - state.uiPosition.scrollTop) > 12) {
      el.scrollTo({
        top: state.uiPosition.scrollTop,
        left: state.uiPosition.scrollLeft,
        behavior: 'smooth',
      });
    }
  }, [state.uiPosition.scrollTop, state.uiPosition.scrollLeft]);

  const scrollDebounceRef = useRef<number | null>(null);
  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (scrollDebounceRef.current) window.clearTimeout(scrollDebounceRef.current);
    scrollDebounceRef.current = window.setTimeout(() => {
      onMutate('uiPosition', 'uiPosition.scrollTop', Math.round(el.scrollTop), 'Updated scroll Y');
    }, 220);
  };

  const widgets = Object.values(state.unsavedWork.widgets).filter((w) => {
    const matchesCat =
      state.navigation.categoryFilter === 'all' || w.type === state.navigation.categoryFilter;
    const q = state.navigation.searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      w.title.toLowerCase().includes(q) ||
      w.config.metric.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const selectedWidget = state.selection.selectedWidgetId
    ? state.unsavedWork.widgets[state.selection.selectedWidgetId]
    : null;

  const startDrag = (e: React.MouseEvent, w: DashboardWidget) => {
    e.stopPropagation();
    onMutate('selection', 'selection.selectedWidgetId', w.id, `Selected "${w.title}"`);
    setDraggingId(w.id);
    dragOriginRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: w.x,
      origY: w.y,
      currentX: w.x,
      currentY: w.y,
    };
    setLocalDragPos({ id: w.id, x: w.x, y: w.y });
  };

  useEffect(() => {
    if (!draggingId) return;

    const handleMove = (e: MouseEvent) => {
      if (!dragOriginRef.current) return;
      const zoom = state.uiPosition.canvasZoom || 1;
      const dx = (e.clientX - dragOriginRef.current.startX) / zoom;
      const dy = (e.clientY - dragOriginRef.current.startY) / zoom;
      const nx = Math.max(16, Math.round(dragOriginRef.current.origX + dx));
      const ny = Math.max(16, Math.round(dragOriginRef.current.origY + dy));
      dragOriginRef.current.currentX = nx;
      dragOriginRef.current.currentY = ny;
      setLocalDragPos({ id: draggingId, x: nx, y: ny });
    };

    const handleUp = () => {
      if (dragOriginRef.current && draggingId) {
        const { currentX, currentY, origX, origY } = dragOriginRef.current;
        if (currentX !== origX || currentY !== origY) {
          onMutate(
            'unsavedWork',
            `unsavedWork.widgets.${draggingId}.x`,
            currentX,
            `Moved widget to X=${currentX}px`
          );
          onMutate(
            'unsavedWork',
            `unsavedWork.widgets.${draggingId}.y`,
            currentY,
            `Moved widget to Y=${currentY}px`
          );
        }
      }
      setDraggingId(null);
      setLocalDragPos(null);
      dragOriginRef.current = null;
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [draggingId, state.uiPosition.canvasZoom, onMutate]);

  const renderWidgetBody = (w: DashboardWidget) => {
    const evalRes = evaluateFormula(w.config.formulaExpr, state);
    const liveVal = evalRes.ok ? evalRes.value : w.config.targetValue;
    const pctToTarget = w.config.targetValue
      ? Math.min(140, Math.round((liveVal / w.config.targetValue) * 100))
      : 100;
    const color = w.accentColor || '#2563EB';

    if (w.type === 'kpi') {
      return (
        <div className="flex flex-col justify-between h-full pt-2">
          <div className="flex items-baseline justify-between gap-2">
            <div className="font-serif-editorial text-4xl font-medium tracking-tight text-slate-900">
              {formatMetricVal(liveVal, w.config.unit)}
            </div>
            <span
              className="text-[10px] font-mono font-semibold uppercase tracking-[0.12em] px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: `${color}18`, color }}
            >
              {pctToTarget}% GOAL
            </span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-[10px] uppercase tracking-[0.12em] text-slate-400">
              <span>Target {formatMetricVal(w.config.targetValue, w.config.unit)}</span>
              <span className="font-semibold text-emerald-600">
                +{state.tempCalculations.whatIfGrowthPct}% growth
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, pctToTarget)}%`, backgroundColor: color }}
              />
            </div>
          </div>
        </div>
      );
    }

    if (w.type === 'line_chart') {
      const churnShift = state.tempCalculations.whatIfChurnPct * 4;
      const y6 = Math.max(14, 26 - state.tempCalculations.whatIfGrowthPct * 0.4);
      const pts = [
        `10,${78 - churnShift * 0.2}`,
        `58,${66 - churnShift * 0.1}`,
        `106,${54}`,
        `154,${42}`,
        `202,${35}`,
        `250,${y6}`,
      ].join(' ');
      const areaPts = `10,88 ${pts} 250,88`;
      const gradId = `bright_grad_${w.id}`;

      return (
        <div className="flex flex-col justify-between h-full">
          <div className="flex items-baseline justify-between">
            <span className="font-serif-editorial text-3xl font-medium text-slate-900">
              {formatMetricVal(liveVal, w.config.unit)}
            </span>
            <span className="text-[10px] uppercase tracking-[0.14em] text-slate-400">6M Trend</span>
          </div>
          <svg viewBox="0 0 260 92" className="w-full h-24 overflow-visible">
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity="0.28" />
                <stop offset="100%" stopColor={color} stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <polygon points={areaPts} fill={`url(#${gradId})`} />
            <polyline
              fill="none"
              stroke={color}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={pts}
            />
            {[10, 58, 106, 154, 202, 250].map((cx, i) => {
              const y = Number(pts.split(' ')[i].split(',')[1]);
              return (
                <circle
                  key={cx}
                  cx={cx}
                  cy={y}
                  r="3.2"
                  fill="#ffffff"
                  stroke={color}
                  strokeWidth="2"
                />
              );
            })}
          </svg>
        </div>
      );
    }

    if (w.type === 'funnel') {
      const stages = [
        { label: 'MQL Leads', pct: 100, opacity: 1 },
        { label: 'Qualified', pct: 68, opacity: 0.8 },
        { label: 'Proposal', pct: 44, opacity: 0.6 },
        {
          label: 'Closed Won',
          pct: Math.min(38, Math.max(14, Math.round(18 + state.tempCalculations.whatIfGrowthPct * 0.5))),
          opacity: 0.45,
        },
      ];
      return (
        <div className="flex flex-col justify-between h-full pt-1">
          <div className="font-serif-editorial text-3xl font-medium text-slate-900">
            {formatMetricVal(liveVal, w.config.unit)}
          </div>
          <div className="space-y-1.5 pb-0.5">
            {stages.map((st) => (
              <div key={st.label} className="space-y-1">
                <div className="flex justify-between text-[10px] uppercase tracking-[0.12em] text-slate-500">
                  <span>{st.label}</span>
                  <span className="font-mono text-slate-800 font-semibold">{st.pct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${st.pct}%`,
                      backgroundColor: color,
                      opacity: st.opacity,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    const bars = [
      { label: 'NA', val: 85 },
      { label: 'EMEA', val: 64 },
      { label: 'APAC', val: Math.min(98, 45 + state.tempCalculations.whatIfGrowthPct) },
      { label: 'LATAM', val: 38 },
    ];
    return (
      <div className="flex flex-col justify-between h-full">
        <div className="flex items-baseline justify-between">
          <span className="font-serif-editorial text-3xl font-medium text-slate-900">
            {formatMetricVal(liveVal, w.config.unit)}
          </span>
          <span className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
            x{state.tempCalculations.whatIfBudgetMultiplier} budget
          </span>
        </div>
        <div className="grid grid-cols-4 gap-3 items-end h-20 pt-2">
          {bars.map((b, i) => (
            <div key={b.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
              <div
                className="w-full rounded-t-md transition-all duration-300"
                style={{
                  height: `${b.val}%`,
                  backgroundColor: i % 2 === 0 ? color : '#0EA5E9',
                }}
              />
              <span className="text-[10px] font-mono uppercase text-slate-500">{b.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden relative bg-[#F5F7FB]">
      {/* Bright Airy Canvas */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          onClick={() => {
            if (state.selection.selectedWidgetId) {
              onMutate('selection', 'selection.selectedWidgetId', null, 'Cleared selection');
            }
            setSettingsOpen(false);
          }}
          className="flex-1 overflow-auto relative bg-[#F5F7FB]"
          style={{
            backgroundImage: `${THEME_SURFACE[state.unsavedWork.dashboardTheme]}, radial-gradient(rgba(37, 99, 235, 0.14) 1px, transparent 1px)`,
            backgroundSize: '100% 100%, 28px 28px',
          }}
        >
          <div
            className="relative min-w-[960px] min-h-[720px] origin-top-left transition-transform duration-150"
            style={{
              transform: `scale(${state.uiPosition.canvasZoom}) translate(${state.uiPosition.canvasPan.x}px, ${state.uiPosition.canvasPan.y}px)`,
            }}
          >
            {widgets.map((w) => {
              const isSelected = state.selection.selectedWidgetId === w.id;
              const x = localDragPos?.id === w.id ? localDragPos.x : w.x;
              const y = localDragPos?.id === w.id ? localDragPos.y : w.y;

              return (
                <div
                  key={w.id}
                  onMouseDown={(e) => startDrag(e, w)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMutate('selection', 'selection.selectedWidgetId', w.id, `Selected "${w.title}"`);
                  }}
                  style={{
                    left: `${x}px`,
                    top: `${y}px`,
                    width: `${w.w}px`,
                    height: `${w.h}px`,
                  }}
                  className={`absolute rounded-xl p-5 bg-white border select-none cursor-grab active:cursor-grabbing flex flex-col overflow-hidden transition-all ${
                    isSelected
                      ? 'border-blue-600 ring-4 ring-blue-600/10 shadow-xl z-10'
                      : 'border-slate-200/90 hover:border-blue-300 shadow-sm hover:shadow-md'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div className="min-w-0">
                      <div
                        className="text-[10px] font-semibold uppercase tracking-[0.16em] truncate"
                        style={{ color: w.accentColor || '#2563EB' }}
                      >
                        {w.config.metric}
                        {w.dirty ? ` · ${w.updatedByDevice}` : ''}
                      </div>
                      <div className="text-xs font-semibold text-slate-900 truncate mt-0.5">
                        {w.title}
                      </div>
                    </div>
                    {w.dirty && (
                      <span
                        className="w-2 h-2 rounded-full bg-amber-500 shrink-0 mt-1 animate-pulse"
                        title="Unsaved draft"
                      />
                    )}
                  </div>

                  <div className="flex-1 min-h-0">{renderWidgetBody(w)}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bright Floating Bottom Dock */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-xl"
        >
          <button
            onClick={onOpenWizard}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-[11px] font-semibold tracking-[0.12em] uppercase transition cursor-pointer shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>
              {state.partialActions.widgetWizard?.active
                ? `Resume Wizard (${state.partialActions.widgetWizard.step}/3)`
                : 'Add Widget'}
            </span>
            <ArrowRight className="w-3 h-3" strokeWidth={1.8} />
          </button>

          <div className="h-5 w-px bg-slate-200" />

          <div className="relative hidden sm:flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search..."
              value={state.navigation.searchQuery}
              onChange={(e) =>
                onMutate('navigation', 'navigation.searchQuery', e.target.value, 'Filtered widgets')
              }
              className="w-32 focus:w-44 transition-all rounded-lg bg-slate-50 border border-transparent focus:border-blue-400 focus:bg-white pl-8 pr-2.5 py-1.5 text-xs text-slate-900 outline-none placeholder:text-slate-400"
            />
          </div>

          <div className="relative">
            <button
              onClick={() => setSettingsOpen((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium tracking-[0.1em] uppercase transition cursor-pointer ${
                settingsOpen
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-700 hover:bg-blue-50 hover:text-blue-600'
              }`}
              title="Data source & canvas options"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span className="hidden md:inline">Options</span>
            </button>

            {settingsOpen && (
              <div className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-72 rounded-xl bg-white border border-slate-200 shadow-2xl p-4 space-y-4">
                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-blue-600">
                    <Database className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Data Source
                  </label>
                  <select
                    value={state.unsavedWork.dataSource}
                    onChange={(e) =>
                      onMutate(
                        'unsavedWork',
                        'unsavedWork.dataSource',
                        e.target.value,
                        'Changed data source'
                      )
                    }
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2 text-xs text-slate-900 outline-none"
                  >
                    <option value="snowflake_prod.revops_mart">snowflake_prod.revops_mart</option>
                    <option value="bigquery_growth.events">bigquery_growth.events</option>
                    <option value="postgres_billing.stripe">postgres_billing.stripe</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-[0.16em] font-semibold text-slate-500 block">
                    Widget Filter
                  </label>
                  <select
                    value={state.navigation.categoryFilter}
                    onChange={(e) =>
                      onMutate(
                        'navigation',
                        'navigation.categoryFilter',
                        e.target.value,
                        `Filtered category: ${e.target.value}`
                      )
                    }
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-2 text-xs text-slate-900 outline-none"
                  >
                    <option value="all">All Types</option>
                    <option value="kpi">KPI Cards</option>
                    <option value="line_chart">Line Charts</option>
                    <option value="bar_chart">Bar Charts</option>
                    <option value="funnel">Funnels</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-semibold text-slate-500">
                    <Palette className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Canvas Glow
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'midnight', label: 'Cobalt' },
                        { id: 'emerald', label: 'Mint' },
                        { id: 'amber', label: 'Coral' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        onClick={() =>
                          onMutate(
                            'unsavedWork',
                            'unsavedWork.dashboardTheme',
                            t.id,
                            `Set canvas glow to ${t.label}`
                          )
                        }
                        className={`py-1.5 rounded-lg text-[10px] tracking-[0.1em] uppercase border transition cursor-pointer ${
                          state.unsavedWork.dashboardTheme === t.id
                            ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-blue-600'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="h-5 w-px bg-slate-200" />

          <div className="flex items-center gap-0.5">
            <button
              onClick={() =>
                onMutate(
                  'uiPosition',
                  'uiPosition.canvasZoom',
                  Math.max(0.6, Number((state.uiPosition.canvasZoom - 0.1).toFixed(2))),
                  'Zoomed out canvas'
                )
              }
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
            <button
              onClick={() => {
                onMutate('uiPosition', 'uiPosition.canvasZoom', 1, 'Reset zoom');
                onMutate('uiPosition', 'uiPosition.canvasPan', { x: 0, y: 0 }, 'Reset pan');
              }}
              className="font-mono text-[11px] text-slate-700 hover:text-blue-600 px-1.5 cursor-pointer"
              title="Reset zoom"
            >
              {Math.round(state.uiPosition.canvasZoom * 100)}%
            </button>
            <button
              onClick={() =>
                onMutate(
                  'uiPosition',
                  'uiPosition.canvasZoom',
                  Math.min(1.5, Number((state.uiPosition.canvasZoom + 0.1).toFixed(2))),
                  'Zoomed in canvas'
                )
              }
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </div>

      {/* Bright Contextual Right Inspector */}
      {selectedWidget && (
        <aside className="w-76 border-l border-slate-200 bg-white p-5 flex flex-col gap-5 overflow-y-auto shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.16em] text-blue-600 font-semibold">
                Edited on {selectedWidget.updatedByDevice}
              </div>
              <div className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                {selectedWidget.title}
              </div>
            </div>
            <button
              onClick={() =>
                onMutate('selection', 'selection.selectedWidgetId', null, 'Closed inspector')
              }
              className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          <div className="grid grid-cols-3 border-b border-slate-200">
            {(['properties', 'data', 'style'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() =>
                  onMutate(
                    'selection',
                    'selection.inspectorTab',
                    tab,
                    `Switched inspector tab to ${tab}`
                  )
                }
                className={`py-2 text-[10px] tracking-[0.16em] uppercase transition cursor-pointer border-b-2 ${
                  state.selection.inspectorTab === tab
                    ? 'border-blue-600 text-blue-600 font-semibold'
                    : 'border-transparent text-slate-400 hover:text-slate-800'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {state.selection.inspectorTab === 'properties' && (
              <>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                    Title
                  </label>
                  <input
                    type="text"
                    value={selectedWidget.title}
                    onFocus={() =>
                      onMutate(
                        'uiPosition',
                        'uiPosition.focusedField',
                        `${selectedWidget.id}.title`,
                        'Focused widget title'
                      )
                    }
                    onChange={(e) =>
                      onMutate(
                        'unsavedWork',
                        `unsavedWork.widgets.${selectedWidget.id}.title`,
                        e.target.value,
                        `Renamed widget to "${e.target.value}"`
                      )
                    }
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white px-3 py-2 text-xs text-slate-900 outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                      X
                    </label>
                    <input
                      type="number"
                      value={selectedWidget.x}
                      onChange={(e) =>
                        onMutate(
                          'unsavedWork',
                          `unsavedWork.widgets.${selectedWidget.id}.x`,
                          Number(e.target.value) || 0,
                          'Adjusted widget X'
                        )
                      }
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                      Y
                    </label>
                    <input
                      type="number"
                      value={selectedWidget.y}
                      onChange={(e) =>
                        onMutate(
                          'unsavedWork',
                          `unsavedWork.widgets.${selectedWidget.id}.y`,
                          Number(e.target.value) || 0,
                          'Adjusted widget Y'
                        )
                      }
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                      Width
                    </label>
                    <input
                      type="number"
                      min={200}
                      max={640}
                      value={selectedWidget.w}
                      onChange={(e) =>
                        onMutate(
                          'unsavedWork',
                          `unsavedWork.widgets.${selectedWidget.id}.w`,
                          Math.max(200, Number(e.target.value) || 260),
                          'Resized widget width'
                        )
                      }
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                      Height
                    </label>
                    <input
                      type="number"
                      min={130}
                      max={420}
                      value={selectedWidget.h}
                      onChange={(e) =>
                        onMutate(
                          'unsavedWork',
                          `unsavedWork.widgets.${selectedWidget.id}.h`,
                          Math.max(130, Number(e.target.value) || 180),
                          'Resized widget height'
                        )
                      }
                      className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            {state.selection.inspectorTab === 'data' && (
              <>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                    Metric
                  </label>
                  <input
                    type="text"
                    value={selectedWidget.config.metric}
                    onChange={(e) =>
                      onMutate(
                        'unsavedWork',
                        `unsavedWork.widgets.${selectedWidget.id}.config.metric`,
                        e.target.value,
                        'Updated widget metric'
                      )
                    }
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                    Target Goal ({selectedWidget.config.unit})
                  </label>
                  <input
                    type="number"
                    value={selectedWidget.config.targetValue}
                    onChange={(e) =>
                      onMutate(
                        'unsavedWork',
                        `unsavedWork.widgets.${selectedWidget.id}.config.targetValue`,
                        Number(e.target.value) || 0,
                        `Updated ${selectedWidget.title} target`
                      )
                    }
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                    Formula
                  </label>
                  <textarea
                    rows={3}
                    value={selectedWidget.config.formulaExpr}
                    onChange={(e) =>
                      onMutate(
                        'unsavedWork',
                        `unsavedWork.widgets.${selectedWidget.id}.config.formulaExpr`,
                        e.target.value,
                        `Updated formula for ${selectedWidget.title}`
                      )
                    }
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white p-2.5 text-xs font-mono text-slate-900 outline-none"
                  />
                </div>
              </>
            )}

            {state.selection.inspectorTab === 'style' && (
              <>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-2">
                    Accent Color
                  </label>
                  <div className="flex items-center gap-2.5">
                    {['#2563EB', '#10B981', '#F97316', '#7C3AED', '#0EA5E9'].map((c) => (
                      <button
                        key={c}
                        onClick={() =>
                          onMutate(
                            'unsavedWork',
                            `unsavedWork.widgets.${selectedWidget.id}.accentColor`,
                            c,
                            'Changed widget accent color'
                          )
                        }
                        className={`w-7 h-7 rounded-full border-2 cursor-pointer transition ${
                          selectedWidget.accentColor === c
                            ? 'border-slate-900 scale-110 ring-2 ring-blue-200'
                            : 'border-white opacity-85 hover:opacity-100 shadow-sm'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                    Chart Type
                  </label>
                  <select
                    value={selectedWidget.type}
                    onChange={(e) =>
                      onMutate(
                        'unsavedWork',
                        `unsavedWork.widgets.${selectedWidget.id}.type`,
                        e.target.value,
                        'Changed widget chart type'
                      )
                    }
                    className="w-full rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 outline-none"
                  >
                    <option value="kpi">KPI Card</option>
                    <option value="line_chart">Line Chart</option>
                    <option value="bar_chart">Bar Chart</option>
                    <option value="funnel">Funnel</option>
                  </select>
                </div>
              </>
            )}
          </div>
        </aside>
      )}
    </div>
  );
};
