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
  midnight: 'radial-gradient(circle at 20% 15%, rgba(0, 0, 0, 0.025), transparent 55%)',
  emerald: 'radial-gradient(circle at 80% 20%, rgba(0, 0, 0, 0.02), transparent 50%)',
  amber: 'radial-gradient(circle at 50% 85%, rgba(0, 0, 0, 0.025), transparent 55%)',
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

    if (w.type === 'kpi') {
      return (
        <div className="flex flex-col justify-between h-full pt-2">
          <div className="flex items-baseline justify-between gap-2">
            <div className="font-serif-editorial text-4xl font-normal tracking-tight text-zinc-950">
              {formatMetricVal(liveVal, w.config.unit)}
            </div>
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] px-2 py-0.5 bg-zinc-100 text-zinc-700">
              {pctToTarget}% GOAL
            </span>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-[10px] uppercase tracking-[0.12em] text-zinc-400">
              <span>Target {formatMetricVal(w.config.targetValue, w.config.unit)}</span>
              <span>+{state.tempCalculations.whatIfGrowthPct}% growth</span>
            </div>
            <div className="h-[2px] bg-zinc-200 overflow-hidden">
              <div
                className="h-full bg-zinc-950 transition-all duration-300"
                style={{ width: `${Math.min(100, pctToTarget)}%` }}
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
      const gradId = `ed_grad_${w.id}`;

      return (
        <div className="flex flex-col justify-between h-full">
          <div className="flex items-baseline justify-between">
            <span className="font-serif-editorial text-3xl font-normal text-zinc-950">
              {formatMetricVal(liveVal, w.config.unit)}
            </span>
            <span className="text-[10px] uppercase tracking-[0.14em] text-zinc-400">6M Trend</span>
          </div>
          <svg viewBox="0 0 260 92" className="w-full h-24 overflow-visible">
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#09090b" stopOpacity="0.09" />
                <stop offset="100%" stopColor="#09090b" stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <polygon points={areaPts} fill={`url(#${gradId})`} />
            <polyline
              fill="none"
              stroke="#09090b"
              strokeWidth="1.6"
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
                  r="2.6"
                  fill="#ffffff"
                  stroke="#09090b"
                  strokeWidth="1.5"
                />
              );
            })}
          </svg>
        </div>
      );
    }

    if (w.type === 'funnel') {
      const stages = [
        { label: 'MQL Leads', pct: 100 },
        { label: 'Qualified', pct: 68 },
        { label: 'Proposal', pct: 44 },
        {
          label: 'Closed Won',
          pct: Math.min(38, Math.max(14, Math.round(18 + state.tempCalculations.whatIfGrowthPct * 0.5))),
        },
      ];
      return (
        <div className="space-y-2.5 pt-1">
          <div className="font-serif-editorial text-3xl font-normal text-zinc-950">
            {formatMetricVal(liveVal, w.config.unit)}
          </div>
          <div className="space-y-2">
            {stages.map((st, idx) => (
              <div key={st.label} className="space-y-1">
                <div className="flex justify-between text-[10px] uppercase tracking-[0.12em] text-zinc-500">
                  <span>{st.label}</span>
                  <span className="font-mono text-zinc-900">{st.pct}%</span>
                </div>
                <div className="h-[3px] bg-zinc-100 overflow-hidden">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${st.pct}%`,
                      backgroundColor: idx === 0 ? '#09090b' : idx === 1 ? '#3f3f46' : idx === 2 ? '#71717a' : '#a1a1aa',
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
          <span className="font-serif-editorial text-3xl font-normal text-zinc-950">
            {formatMetricVal(liveVal, w.config.unit)}
          </span>
          <span className="text-[10px] uppercase tracking-[0.14em] text-zinc-400">
            x{state.tempCalculations.whatIfBudgetMultiplier} budget
          </span>
        </div>
        <div className="grid grid-cols-4 gap-3 items-end h-20 pt-2">
          {bars.map((b, i) => (
            <div key={b.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
              <div
                className="w-full transition-all duration-300"
                style={{
                  height: `${b.val}%`,
                  backgroundColor: i % 2 === 0 ? '#09090b' : '#a1a1aa',
                }}
              />
              <span className="text-[10px] font-mono uppercase text-zinc-500">{b.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden relative bg-white">
      {/* Crisp Editorial Canvas */}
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
          className="flex-1 overflow-auto relative bg-[#fcfcfb]"
          style={{
            backgroundImage: `${THEME_SURFACE[state.unsavedWork.dashboardTheme]}, radial-gradient(rgba(9, 9, 11, 0.06) 1px, transparent 1px)`,
            backgroundSize: '100% 100%, 30px 30px',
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
                  className={`absolute p-5 bg-white border select-none cursor-grab active:cursor-grabbing flex flex-col transition-all ${
                    isSelected
                      ? 'border-zinc-950 shadow-xl z-10'
                      : 'border-zinc-200 hover:border-zinc-400 shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-[0.16em] text-zinc-400 truncate">
                        {w.config.metric}
                        {w.dirty ? ` · ${w.updatedByDevice}` : ''}
                      </div>
                      <div className="text-xs font-medium text-zinc-950 truncate mt-0.5">
                        {w.title}
                      </div>
                    </div>
                    {w.dirty && (
                      <span
                        className="w-1.5 h-1.5 bg-zinc-950 shrink-0 mt-1 animate-pulse"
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

        {/* Sharp Architectural Bottom Floating Dock */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-2 py-1.5 bg-white/95 backdrop-blur-md border border-zinc-200 shadow-xl"
        >
          <button
            onClick={onOpenWizard}
            className="flex items-center gap-2 px-4 py-2 bg-[#0a0a0a] hover:bg-zinc-800 text-white text-[11px] font-medium tracking-[0.14em] uppercase transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>
              {state.partialActions.widgetWizard?.active
                ? `Resume Wizard (${state.partialActions.widgetWizard.step}/3)`
                : 'Add Widget'}
            </span>
            <ArrowRight className="w-3 h-3" strokeWidth={1.5} />
          </button>

          <div className="h-5 w-px bg-zinc-200" />

          <div className="relative hidden sm:flex items-center">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5" strokeWidth={1.4} />
            <input
              type="text"
              placeholder="Search..."
              value={state.navigation.searchQuery}
              onChange={(e) =>
                onMutate('navigation', 'navigation.searchQuery', e.target.value, 'Filtered widgets')
              }
              className="w-32 focus:w-44 transition-all bg-zinc-50 border border-transparent focus:border-zinc-300 focus:bg-white pl-8 pr-2.5 py-1.5 text-xs text-zinc-900 outline-none placeholder:text-zinc-400"
            />
          </div>

          <div className="relative">
            <button
              onClick={() => setSettingsOpen((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] tracking-[0.12em] uppercase transition cursor-pointer ${
                settingsOpen
                  ? 'bg-zinc-950 text-white'
                  : 'text-zinc-700 hover:bg-zinc-100'
              }`}
              title="Data source & canvas options"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.4} />
              <span className="hidden md:inline">Options</span>
            </button>

            {settingsOpen && (
              <div className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-72 bg-white border border-zinc-200 shadow-2xl p-4 space-y-4">
                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-medium text-zinc-500">
                    <Database className="w-3.5 h-3.5" strokeWidth={1.4} />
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
                    className="w-full bg-zinc-50 border border-zinc-200 px-2.5 py-2 text-xs text-zinc-900 outline-none"
                  >
                    <option value="snowflake_prod.revops_mart">snowflake_prod.revops_mart</option>
                    <option value="bigquery_growth.events">bigquery_growth.events</option>
                    <option value="postgres_billing.stripe">postgres_billing.stripe</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-[0.16em] font-medium text-zinc-500 block">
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
                    className="w-full bg-zinc-50 border border-zinc-200 px-2.5 py-2 text-xs text-zinc-900 outline-none"
                  >
                    <option value="all">All Types</option>
                    <option value="kpi">KPI Cards</option>
                    <option value="line_chart">Line Charts</option>
                    <option value="bar_chart">Bar Charts</option>
                    <option value="funnel">Funnels</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] font-medium text-zinc-500">
                    <Palette className="w-3.5 h-3.5" strokeWidth={1.4} />
                    Surface Tone
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['midnight', 'emerald', 'amber'] as const).map((t, i) => (
                      <button
                        key={t}
                        onClick={() =>
                          onMutate(
                            'unsavedWork',
                            'unsavedWork.dashboardTheme',
                            t,
                            `Set canvas tone ${i + 1}`
                          )
                        }
                        className={`py-1.5 text-[10px] tracking-[0.12em] uppercase border transition cursor-pointer ${
                          state.unsavedWork.dashboardTheme === t
                            ? 'bg-zinc-950 text-white border-zinc-950 font-medium'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:text-zinc-950'
                        }`}
                      >
                        Tone {i + 1}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="h-5 w-px bg-zinc-200" />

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
              className="p-1.5 hover:bg-zinc-100 text-zinc-700 cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" strokeWidth={1.4} />
            </button>
            <button
              onClick={() => {
                onMutate('uiPosition', 'uiPosition.canvasZoom', 1, 'Reset zoom');
                onMutate('uiPosition', 'uiPosition.canvasPan', { x: 0, y: 0 }, 'Reset pan');
              }}
              className="font-mono text-[11px] text-zinc-700 hover:text-zinc-950 px-1.5 cursor-pointer"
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
              className="p-1.5 hover:bg-zinc-100 text-zinc-700 cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" strokeWidth={1.4} />
            </button>
          </div>
        </div>
      </div>

      {/* Sharp Contextual Right Inspector */}
      {selectedWidget && (
        <aside className="w-76 border-l border-zinc-200 bg-white p-5 flex flex-col gap-5 overflow-y-auto shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.16em] text-zinc-400">
                Edited on {selectedWidget.updatedByDevice}
              </div>
              <div className="text-sm font-medium text-zinc-950 truncate mt-0.5">
                {selectedWidget.title}
              </div>
            </div>
            <button
              onClick={() =>
                onMutate('selection', 'selection.selectedWidgetId', null, 'Closed inspector')
              }
              className="p-1 hover:bg-zinc-100 text-zinc-400 hover:text-zinc-950 cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.4} />
            </button>
          </div>

          <div className="grid grid-cols-3 border-b border-zinc-200">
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
                    ? 'border-zinc-950 text-zinc-950 font-medium'
                    : 'border-transparent text-zinc-400 hover:text-zinc-800'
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
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-zinc-500 mb-1.5">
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
                    className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 focus:bg-white px-3 py-2 text-xs text-zinc-950 outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-zinc-500 mb-1.5">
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
                      className="w-full bg-zinc-50 border border-zinc-200 px-3 py-2 text-xs text-zinc-900 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-zinc-500 mb-1.5">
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
                      className="w-full bg-zinc-50 border border-zinc-200 px-3 py-2 text-xs text-zinc-900 outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-zinc-500 mb-1.5">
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
                      className="w-full bg-zinc-50 border border-zinc-200 px-3 py-2 text-xs text-zinc-900 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase tracking-[0.14em] text-zinc-500 mb-1.5">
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
                      className="w-full bg-zinc-50 border border-zinc-200 px-3 py-2 text-xs text-zinc-900 outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            {state.selection.inspectorTab === 'data' && (
              <>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-zinc-500 mb-1.5">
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
                    className="w-full bg-zinc-50 border border-zinc-200 px-3 py-2 text-xs text-zinc-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-zinc-500 mb-1.5">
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
                    className="w-full bg-zinc-50 border border-zinc-200 px-3 py-2 text-xs text-zinc-950 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-zinc-500 mb-1.5">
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
                    className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-950 focus:bg-white p-2.5 text-xs font-mono text-zinc-900 outline-none"
                  />
                </div>
              </>
            )}

            {state.selection.inspectorTab === 'style' && (
              <>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-zinc-500 mb-2">
                    Ink Shade
                  </label>
                  <div className="flex items-center gap-2.5">
                    {['#09090b', '#27272a', '#52525b', '#71717a', '#a1a1aa'].map((c) => (
                      <button
                        key={c}
                        onClick={() =>
                          onMutate(
                            'unsavedWork',
                            `unsavedWork.widgets.${selectedWidget.id}.accentColor`,
                            c,
                            'Changed widget shade'
                          )
                        }
                        className={`w-6 h-6 border cursor-pointer transition ${
                          selectedWidget.accentColor === c
                            ? 'border-zinc-950 scale-110 ring-1 ring-zinc-950'
                            : 'border-zinc-300 opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-[0.14em] text-zinc-500 mb-1.5">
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
                    className="w-full bg-zinc-50 border border-zinc-200 px-3 py-2 text-xs text-zinc-900 outline-none"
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
