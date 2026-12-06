import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Database,
  Filter,
  Move,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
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

const THEME_BG: Record<OperationalState['unsavedWork']['dashboardTheme'], string> = {
  midnight: 'from-slate-950 via-slate-900 to-indigo-950/30',
  emerald: 'from-slate-950 via-slate-900 to-emerald-950/30',
  amber: 'from-slate-950 via-slate-900 to-amber-950/25',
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
  const dragOriginRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    currentX: number;
    currentY: number;
  } | null>(null);
  const [localDragPos, setLocalDragPos] = useState<{ id: string; x: number; y: number } | null>(null);

  // Restore exact scroll position when operational state restores from another device/crash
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
      const nx = Math.max(12, Math.round(dragOriginRef.current.origX + dx));
      const ny = Math.max(12, Math.round(dragOriginRef.current.origY + dy));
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
            `Moved widget horizontally to ${currentX}px`
          );
          onMutate(
            'unsavedWork',
            `unsavedWork.widgets.${draggingId}.y`,
            currentY,
            `Moved widget vertically to ${currentY}px`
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
        <div className="flex flex-col justify-between h-full">
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-2xl font-bold tracking-tight text-white">
              {formatMetricVal(liveVal, w.config.unit)}
            </div>
            <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
              {pctToTarget}% of goal
            </span>
          </div>
          <div className="text-[11px] text-slate-400">
            Target: {formatMetricVal(w.config.targetValue, w.config.unit)} · What-if growth{' '}
            {state.tempCalculations.whatIfGrowthPct}%
          </div>
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, pctToTarget)}%`, backgroundColor: w.accentColor }}
            />
          </div>
        </div>
      );
    }

    if (w.type === 'line_chart') {
      const churnShift = state.tempCalculations.whatIfChurnPct * 4;
      const pts = [
        `10,${78 - churnShift * 0.2}`,
        `55,${66 - churnShift * 0.1}`,
        `100,${54}`,
        `145,${42}`,
        `190,${35}`,
        `240,${Math.max(12, 26 - state.tempCalculations.whatIfGrowthPct * 0.4)}`,
      ].join(' ');
      return (
        <div className="flex flex-col justify-between h-full">
          <div className="flex items-center justify-between text-xs">
            <span className="text-lg font-bold text-white">
              {formatMetricVal(liveVal, w.config.unit)}
            </span>
            <span className="text-[11px] text-slate-400 font-mono">6-Month Trajectory</span>
          </div>
          <svg viewBox="0 0 260 90" className="w-full h-24 overflow-visible">
            <polyline
              fill="none"
              stroke={w.accentColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={pts}
            />
            {[10, 55, 100, 145, 190, 240].map((cx, i) => {
              const y = Number(pts.split(' ')[i].split(',')[1]);
              return <circle key={cx} cx={cx} cy={y} r="3.5" fill="#fff" stroke={w.accentColor} strokeWidth="2" />;
            })}
          </svg>
        </div>
      );
    }

    if (w.type === 'funnel') {
      const stages = [
        { label: 'MQL Leads', pct: 100 },
        { label: 'SQL Qualified', pct: 68 },
        { label: 'Security Review', pct: 42 },
        { label: 'Closed Won', pct: Math.min(38, Math.max(14, Math.round(18 + state.tempCalculations.whatIfGrowthPct * 0.5))) },
      ];
      return (
        <div className="space-y-1.5">
          <div className="text-sm font-bold text-white mb-1">
            {formatMetricVal(liveVal, w.config.unit)}{' '}
            <span className="text-[11px] font-normal text-slate-400">projected</span>
          </div>
          {stages.map((st) => (
            <div key={st.label} className="space-y-0.5">
              <div className="flex justify-between text-[10px] text-slate-300">
                <span>{st.label}</span>
                <span className="font-mono">{st.pct}%</span>
              </div>
              <div className="h-2 rounded bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded transition-all"
                  style={{ width: `${st.pct}%`, backgroundColor: w.accentColor }}
                />
              </div>
            </div>
          ))}
        </div>
      );
    }

    // bar_chart / table
    const bars = [
      { label: 'NA', val: 85 },
      { label: 'EMEA', val: 64 },
      { label: 'APAC', val: Math.min(98, 45 + state.tempCalculations.whatIfGrowthPct) },
      { label: 'LATAM', val: 38 },
    ];
    return (
      <div className="flex flex-col justify-between h-full">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="text-base font-bold text-white">
            {formatMetricVal(liveVal, w.config.unit)}
          </span>
          <span className="text-[11px] text-slate-400">Budget x{state.tempCalculations.whatIfBudgetMultiplier}</span>
        </div>
        <div className="grid grid-cols-4 gap-2 items-end h-20 pt-2">
          {bars.map((b) => (
            <div key={b.label} className="flex flex-col items-center gap-1 h-full justify-end">
              <div
                className="w-full rounded-t transition-all duration-300"
                style={{
                  height: `${b.val}%`,
                  backgroundColor: w.accentColor,
                  opacity: 0.88,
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
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Left Palette */}
      {state.navigation.leftPanelOpen ? (
        <aside className="w-64 border-r border-slate-800 bg-slate-950/90 p-3 flex flex-col gap-4 overflow-y-auto shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Studio Controls
            </span>
            <button
              onClick={() =>
                onMutate('navigation', 'navigation.leftPanelOpen', false, 'Collapsed left panel')
              }
              className="p-1 rounded hover:bg-slate-800 text-slate-400 cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={onOpenWizard}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-500/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {state.partialActions.widgetWizard?.active
              ? `Resume Widget Wizard (${state.partialActions.widgetWizard.step}/3)`
              : 'Add Widget Wizard'}
          </button>

          {/* Search & Category Filter */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="Filter widgets..."
                value={state.navigation.searchQuery}
                onChange={(e) =>
                  onMutate('navigation', 'navigation.searchQuery', e.target.value, 'Filtered widgets')
                }
                className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-slate-200 outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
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
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-200 outline-none"
              >
                <option value="all">All Component Types</option>
                <option value="kpi">KPI Cards</option>
                <option value="line_chart">Line Charts</option>
                <option value="bar_chart">Bar Charts</option>
                <option value="funnel">Funnels</option>
              </select>
            </div>
          </div>

          {/* Stage 1: Data Source */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              Data Source (Stage 1)
            </div>
            <select
              value={state.unsavedWork.dataSource}
              onChange={(e) =>
                onMutate('unsavedWork', 'unsavedWork.dataSource', e.target.value, 'Changed data source')
              }
              className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-200 outline-none"
            >
              <option value="snowflake_prod.revops_mart">snowflake_prod.revops_mart</option>
              <option value="bigquery_growth.events">bigquery_growth.events</option>
              <option value="postgres_billing.stripe">postgres_billing.stripe</option>
            </select>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Auto-refresh (sec)</span>
              <input
                type="number"
                min={5}
                max={300}
                value={state.unsavedWork.refreshIntervalSec}
                onChange={(e) =>
                  onMutate(
                    'unsavedWork',
                    'unsavedWork.refreshIntervalSec',
                    Number(e.target.value) || 30,
                    'Changed refresh cadence'
                  )
                }
                className="w-16 bg-slate-900 border border-slate-800 rounded px-2 py-0.5 text-xs text-right text-slate-200"
              />
            </div>
          </div>

          {/* Theme Selector */}
          <div className="space-y-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Palette className="w-3.5 h-3.5 text-violet-400" />
              Canvas Theme
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['midnight', 'emerald', 'amber'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() =>
                    onMutate('unsavedWork', 'unsavedWork.dashboardTheme', t, `Set theme to ${t}`)
                  }
                  className={`py-1.5 rounded-lg text-[11px] capitalize border transition cursor-pointer ${
                    state.unsavedWork.dashboardTheme === t
                      ? 'bg-indigo-500/20 border-indigo-500 text-indigo-200 font-semibold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Live What-If Mini Summary */}
          <div className="mt-auto p-2.5 rounded-xl bg-indigo-950/30 border border-indigo-500/25 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-300">
              <Sparkles className="w-3.5 h-3.5" />
              Live Temp Simulation
            </div>
            <div className="text-[11px] text-slate-300 font-mono">
              Growth +{state.tempCalculations.whatIfGrowthPct}% · Churn{' '}
              {state.tempCalculations.whatIfChurnPct}%
            </div>
            <div className="text-[10px] text-slate-400">
              Switch to Stage 3 to adjust live formulas & sliders.
            </div>
          </div>
        </aside>
      ) : (
        <div className="border-r border-slate-800 bg-slate-950 p-1.5 flex flex-col items-center">
          <button
            onClick={() =>
              onMutate('navigation', 'navigation.leftPanelOpen', true, 'Opened left panel')
            }
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
            title="Expand Studio Controls"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Center Spatial Canvas */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Canvas Viewport Toolbar */}
        <div className="h-10 border-b border-slate-800/80 bg-slate-900/40 px-3 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2 text-slate-400">
            <Move className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden sm:inline">Drag widgets to reposition · Scroll & zoom state syncs live</span>
            <span className="sm:hidden">Drag & zoom synced</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() =>
                onMutate(
                  'uiPosition',
                  'uiPosition.canvasZoom',
                  Math.max(0.6, Number((state.uiPosition.canvasZoom - 0.1).toFixed(2))),
                  'Zoomed out canvas'
                )
              }
              className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] text-slate-300 w-11 text-center">
              {Math.round(state.uiPosition.canvasZoom * 100)}%
            </span>
            <button
              onClick={() =>
                onMutate(
                  'uiPosition',
                  'uiPosition.canvasZoom',
                  Math.min(1.5, Number((state.uiPosition.canvasZoom + 0.1).toFixed(2))),
                  'Zoomed in canvas'
                )
              }
              className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                onMutate('uiPosition', 'uiPosition.canvasZoom', 1, 'Reset canvas zoom');
                onMutate('uiPosition', 'uiPosition.canvasPan', { x: 0, y: 0 }, 'Reset canvas pan');
              }}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-300 cursor-pointer"
            >
              Reset View
            </button>
          </div>
        </div>

        {/* Scrollable Grid Canvas */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          onClick={() => onMutate('selection', 'selection.selectedWidgetId', null, 'Cleared selection')}
          className={`flex-1 overflow-auto relative bg-gradient-to-br ${
            THEME_BG[state.unsavedWork.dashboardTheme]
          }`}
          style={{
            backgroundImage:
              'radial-gradient(rgba(148, 163, 184, 0.14) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        >
          <div
            className="relative min-w-[920px] min-h-[720px] origin-top-left transition-transform duration-150"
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
                  className={`absolute rounded-2xl p-4 bg-slate-900/90 backdrop-blur border shadow-xl select-none cursor-grab active:cursor-grabbing flex flex-col transition-shadow ${
                    isSelected
                      ? 'border-indigo-400 ring-2 ring-indigo-500/40 shadow-indigo-500/20 z-10'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate">{w.title}</div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                        <span className="uppercase font-mono">{w.type.replace('_', ' ')}</span>
                        <span>·</span>
                        <span className="truncate">{w.updatedByDevice}</span>
                      </div>
                    </div>
                    {w.dirty && (
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                        Unsaved
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-h-0">{renderWidgetBody(w)}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Widget Inspector */}
      {state.navigation.rightPanelOpen ? (
        <aside className="w-72 border-l border-slate-800 bg-slate-950/90 p-3 flex flex-col gap-3 overflow-y-auto shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Widget Inspector
            </span>
            <button
              onClick={() =>
                onMutate('navigation', 'navigation.rightPanelOpen', false, 'Collapsed inspector')
              }
              className="p-1 rounded hover:bg-slate-800 text-slate-400 cursor-pointer"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          </div>

          {/* Inspector Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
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
                className={`py-1 rounded-md text-[11px] font-medium capitalize transition cursor-pointer ${
                  state.selection.inspectorTab === tab
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {!selectedWidget ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-4 text-slate-500 text-xs">
              <BarChart3 className="w-8 h-8 mb-2 opacity-40" />
              Select any widget on the canvas to inspect or edit its operational state.
            </div>
          ) : (
            <div className="space-y-3">
              {state.selection.inspectorTab === 'properties' && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Widget Title</label>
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
                      className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">X Position</label>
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
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Y Position</label>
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
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-200"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Width (px)</label>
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
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-200"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Height (px)</label>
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
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-slate-200"
                      />
                    </div>
                  </div>
                </>
              )}

              {state.selection.inspectorTab === 'data' && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Metric Name</label>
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
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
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
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Live Formula Expression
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
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs font-mono text-cyan-200 outline-none focus:border-indigo-500"
                    />
                    <div className="text-[10px] text-slate-500 mt-1">
                      Variables: <code>growth</code>, <code>churn</code>, <code>budget</code>,{' '}
                      <code>mrr</code>
                    </div>
                  </div>
                </>
              )}

              {state.selection.inspectorTab === 'style' && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1.5">Accent Color</label>
                    <div className="flex items-center gap-2">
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
                              : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Visualization Type</label>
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
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                    >
                      <option value="kpi">KPI Metric Card</option>
                      <option value="line_chart">Line Trajectory Chart</option>
                      <option value="bar_chart">Regional Bar Chart</option>
                      <option value="funnel">Conversion Funnel</option>
                    </select>
                  </div>
                </>
              )}

              <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-indigo-400" />
                Last edited by <span className="text-slate-200 font-medium">{selectedWidget.updatedByDevice}</span>
              </div>
            </div>
          )}
        </aside>
      ) : (
        <div className="border-l border-slate-800 bg-slate-950 p-1.5 flex flex-col items-center">
          <button
            onClick={() =>
              onMutate('navigation', 'navigation.rightPanelOpen', true, 'Opened inspector')
            }
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
            title="Expand Inspector"
          >
            <PanelRightOpen className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
