import React, { useEffect, useRef, useState } from 'react';
import {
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

const THEME_GLOW: Record<OperationalState['unsavedWork']['dashboardTheme'], string> = {
  midnight: 'radial-gradient(circle at 25% 20%, rgba(99, 102, 241, 0.14), transparent 55%)',
  emerald: 'radial-gradient(circle at 25% 20%, rgba(16, 185, 129, 0.14), transparent 55%)',
  amber: 'radial-gradient(circle at 25% 20%, rgba(245, 158, 11, 0.14), transparent 55%)',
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
        <div className="flex flex-col justify-between h-full pt-1">
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-3xl font-bold tracking-tight text-white">
              {formatMetricVal(liveVal, w.config.unit)}
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300">
              {pctToTarget}% goal
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>Target {formatMetricVal(w.config.targetValue, w.config.unit)}</span>
              <span>+{state.tempCalculations.whatIfGrowthPct}% growth</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, pctToTarget)}%`, backgroundColor: w.accentColor }}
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
      const gradId = `grad_${w.id}`;

      return (
        <div className="flex flex-col justify-between h-full">
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-white">
              {formatMetricVal(liveVal, w.config.unit)}
            </span>
            <span className="text-[11px] text-slate-400">6M trend</span>
          </div>
          <svg viewBox="0 0 260 92" className="w-full h-24 overflow-visible">
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={w.accentColor} stopOpacity="0.32" />
                <stop offset="100%" stopColor={w.accentColor} stopOpacity="0.0" />
              </linearGradient>
            </defs>
            <polygon points={areaPts} fill={`url(#${gradId})`} />
            <polyline
              fill="none"
              stroke={w.accentColor}
              strokeWidth="2.5"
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
                  r="3"
                  fill="#0b1020"
                  stroke={w.accentColor}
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
        { label: 'MQL Leads', pct: 100 },
        { label: 'Qualified', pct: 68 },
        { label: 'Proposal', pct: 44 },
        {
          label: 'Closed Won',
          pct: Math.min(38, Math.max(14, Math.round(18 + state.tempCalculations.whatIfGrowthPct * 0.5))),
        },
      ];
      return (
        <div className="space-y-2 pt-1">
          <div className="text-xl font-bold text-white">
            {formatMetricVal(liveVal, w.config.unit)}
          </div>
          <div className="space-y-1.5">
            {stages.map((st) => (
              <div key={st.label} className="space-y-0.5">
                <div className="flex justify-between text-[10px] text-slate-300">
                  <span>{st.label}</span>
                  <span className="font-mono text-slate-400">{st.pct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${st.pct}%`, backgroundColor: w.accentColor }}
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
          <span className="text-xl font-bold text-white">
            {formatMetricVal(liveVal, w.config.unit)}
          </span>
          <span className="text-[11px] text-slate-400">
            x{state.tempCalculations.whatIfBudgetMultiplier} budget
          </span>
        </div>
        <div className="grid grid-cols-4 gap-3 items-end h-20 pt-2">
          {bars.map((b) => (
            <div key={b.label} className="flex flex-col items-center gap-1 h-full justify-end">
              <div
                className="w-full rounded-t-md transition-all duration-300"
                style={{
                  height: `${b.val}%`,
                  backgroundColor: w.accentColor,
                  opacity: 0.85,
                }}
              />
              <span className="text-[10px] font-mono text-slate-400">{b.label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden relative">
      {/* Spacious Spatial Canvas */}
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
          className="flex-1 overflow-auto relative bg-[#060913]"
          style={{
            backgroundImage: `${THEME_GLOW[state.unsavedWork.dashboardTheme]}, radial-gradient(rgba(148, 163, 184, 0.12) 1px, transparent 1px)`,
            backgroundSize: '100% 100%, 26px 26px',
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
                  className={`absolute rounded-2xl p-4 bg-[#0d1324]/90 backdrop-blur-xl border shadow-2xl select-none cursor-grab active:cursor-grabbing flex flex-col transition-all ${
                    isSelected
                      ? 'border-indigo-400/80 ring-2 ring-indigo-500/30 shadow-indigo-500/15 z-10'
                      : 'border-white/[0.08] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-slate-100 truncate">
                        {w.title}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        {w.config.metric}
                        {w.dirty ? ` · Edited on ${w.updatedByDevice}` : ''}
                      </div>
                    </div>
                    {w.dirty && (
                      <span
                        className="w-2 h-2 rounded-full bg-amber-400 shrink-0 mt-1.5 shadow-sm shadow-amber-400/50"
                        title="Unsaved changes"
                      />
                    )}
                  </div>

                  <div className="flex-1 min-h-0">{renderWidgetBody(w)}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Floating Minimal Canvas Dock */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#0d1324]/90 backdrop-blur-xl border border-white/10 shadow-2xl"
        >
          <button
            onClick={onOpenWizard}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>
              {state.partialActions.widgetWizard?.active
                ? `Resume Wizard (${state.partialActions.widgetWizard.step}/3)`
                : 'Add Widget'}
            </span>
          </button>

          <div className="h-4 w-px bg-white/10" />

          {/* Compact Search */}
          <div className="relative hidden sm:flex items-center">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5" />
            <input
              type="text"
              placeholder="Search..."
              value={state.navigation.searchQuery}
              onChange={(e) =>
                onMutate('navigation', 'navigation.searchQuery', e.target.value, 'Filtered widgets')
              }
              className="w-32 focus:w-44 transition-all bg-white/[0.04] border border-white/[0.07] focus:border-indigo-500/60 rounded-full pl-8 pr-2.5 py-1 text-xs text-slate-200 outline-none"
            />
          </div>

          {/* Canvas Settings Popover (Data Source, Theme, Type Filter) */}
          <div className="relative">
            <button
              onClick={() => setSettingsOpen((v) => !v)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                settingsOpen
                  ? 'bg-white/15 text-white'
                  : 'text-slate-300 hover:bg-white/[0.07]'
              }`}
              title="Data source, filter & theme"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Canvas</span>
            </button>

            {settingsOpen && (
              <div className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-72 rounded-2xl bg-[#0e1424] border border-white/10 shadow-2xl p-4 space-y-3.5">
                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                    <Database className="w-3.5 h-3.5 text-cyan-400" />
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
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                  >
                    <option value="snowflake_prod.revops_mart">snowflake_prod.revops_mart</option>
                    <option value="bigquery_growth.events">bigquery_growth.events</option>
                    <option value="postgres_billing.stripe">postgres_billing.stripe</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold text-slate-300 block">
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
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                  >
                    <option value="all">All Types</option>
                    <option value="kpi">KPI Cards</option>
                    <option value="line_chart">Line Charts</option>
                    <option value="bar_chart">Bar Charts</option>
                    <option value="funnel">Funnels</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                    <Palette className="w-3.5 h-3.5 text-violet-400" />
                    Ambient Theme
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['midnight', 'emerald', 'amber'] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() =>
                          onMutate(
                            'unsavedWork',
                            'unsavedWork.dashboardTheme',
                            t,
                            `Set theme to ${t}`
                          )
                        }
                        className={`py-1.5 rounded-xl text-[11px] capitalize border transition cursor-pointer ${
                          state.unsavedWork.dashboardTheme === t
                            ? 'bg-indigo-500/20 border-indigo-500/60 text-white font-semibold'
                            : 'bg-slate-950 border-white/10 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="h-4 w-px bg-white/10" />

          {/* Zoom Controls */}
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
              className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                onMutate('uiPosition', 'uiPosition.canvasZoom', 1, 'Reset zoom');
                onMutate('uiPosition', 'uiPosition.canvasPan', { x: 0, y: 0 }, 'Reset pan');
              }}
              className="font-mono text-[11px] text-slate-300 hover:text-white px-1.5 cursor-pointer"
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
              className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Contextual Right Inspector (only appears when a widget is selected) */}
      {selectedWidget && (
        <aside className="w-72 border-l border-white/[0.07] bg-[#090d18]/95 backdrop-blur-xl p-4 flex flex-col gap-4 overflow-y-auto shrink-0">
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">
                {selectedWidget.title}
              </div>
              <div className="text-[10px] text-slate-400">
                Edited on {selectedWidget.updatedByDevice}
              </div>
            </div>
            <button
              onClick={() =>
                onMutate('selection', 'selection.selectedWidgetId', null, 'Closed inspector')
              }
              className="p-1 rounded-lg hover:bg-white/[0.07] text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.06]">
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
                className={`py-1 rounded-lg text-[11px] font-medium capitalize transition cursor-pointer ${
                  state.selection.inspectorTab === tab
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="space-y-3.5">
            {state.selection.inspectorTab === 'properties' && (
              <>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Title</label>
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
                    className="w-full bg-slate-950 border border-white/10 focus:border-indigo-500 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">X</label>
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
                      className="w-full bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Y</label>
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
                      className="w-full bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Width</label>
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
                      className="w-full bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Height</label>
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
                      className="w-full bg-slate-950 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            {state.selection.inspectorTab === 'data' && (
              <>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Metric</label>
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
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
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
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Formula</label>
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
                    className="w-full bg-slate-950 border border-white/10 rounded-xl p-2.5 text-xs font-mono text-cyan-200 outline-none focus:border-indigo-500"
                  />
                </div>
              </>
            )}

            {state.selection.inspectorTab === 'style' && (
              <>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-2">Accent Color</label>
                  <div className="flex items-center gap-2.5">
                    {['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#06b6d4'].map((c) => (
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
                            ? 'border-white scale-110'
                            : 'border-transparent opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Chart Type</label>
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
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-200 outline-none"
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
