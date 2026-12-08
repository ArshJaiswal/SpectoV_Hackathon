import {
  ConflictRecord,
  DashboardWidget,
  DeviceType,
  OperationalState,
  RecoveryBrief,
  StateCategory,
  StateOp,
  VectorClock,
  WorkflowStage,
} from './types';

export function createInitialStages(): WorkflowStage[] {
  return [
    {
      stage: 1,
      key: 'source',
      title: 'Data Source & Ingestion',
      subtitle: 'Warehouse stream & refresh cadence',
      completedItems: ['connect_warehouse', 'verify_schema'],
      totalItems: ['connect_warehouse', 'verify_schema', 'set_refresh_rate'],
    },
    {
      stage: 2,
      key: 'layout',
      title: 'Canvas & Widget Layout',
      subtitle: 'Spatial grid, cards & visual hierarchy',
      completedItems: ['place_core_kpis'],
      totalItems: ['place_core_kpis', 'arrange_grid', 'configure_theme'],
    },
    {
      stage: 3,
      key: 'metrics',
      title: 'Metrics & Calculations',
      subtitle: 'KPI targets, formulas & what-if models',
      completedItems: [],
      totalItems: ['define_mrr_formula', 'calibrate_what_if', 'validate_targets'],
    },
    {
      stage: 4,
      key: 'permissions',
      title: 'Permissions & Access',
      subtitle: 'Role matrix, share scope & invites',
      completedItems: [],
      totalItems: ['configure_role_matrix', 'set_share_scope', 'review_pending_invites'],
    },
    {
      stage: 5,
      key: 'publish',
      title: 'Final Review & Publish',
      subtitle: 'Audit unsaved work & deploy live',
      completedItems: [],
      totalItems: ['audit_unsaved_changes', 'sign_off_checklist', 'publish_live'],
    },
  ];
}

export function createInitialWidgets(deviceLabel: string): Record<string, DashboardWidget> {
  const now = Date.now();
  return {
    w_mrr: {
      id: 'w_mrr',
      title: 'Net Monthly Recurring Revenue',
      type: 'kpi',
      x: 64,
      y: 40,
      w: 360,
      h: 200,
      accentColor: '#2563EB',
      config: {
        metric: 'MRR',
        aggregation: 'sum',
        targetValue: 185000,
        unit: '$',
        formulaExpr: '142000 * (1 + growth / 100) - (142000 * churn / 100)',
      },
      dirty: false,
      updatedAt: now,
      updatedByDevice: deviceLabel,
    },
    w_churn: {
      id: 'w_churn',
      title: 'Cohort Retention & Churn',
      type: 'line_chart',
      x: 456,
      y: 40,
      w: 420,
      h: 240,
      accentColor: '#10B981',
      config: {
        metric: 'Net Retention',
        aggregation: 'avg',
        targetValue: 96,
        unit: '%',
        formulaExpr: '100 - churn * 1.15 + growth * 0.2',
      },
      dirty: false,
      updatedAt: now,
      updatedByDevice: deviceLabel,
    },
    w_pipeline: {
      id: 'w_pipeline',
      title: 'Enterprise Conversion Funnel',
      type: 'funnel',
      x: 64,
      y: 272,
      w: 360,
      h: 268,
      accentColor: '#F97316',
      config: {
        metric: 'Qualified ARR',
        aggregation: 'growth',
        targetValue: 420000,
        unit: '$',
        formulaExpr: '310000 * budget * (1 + growth / 200)',
      },
      dirty: false,
      updatedAt: now,
      updatedByDevice: deviceLabel,
    },
    w_regions: {
      id: 'w_regions',
      title: 'ARR Velocity by Region',
      type: 'bar_chart',
      x: 456,
      y: 312,
      w: 420,
      h: 228,
      accentColor: '#7C3AED',
      config: {
        metric: 'Regional ARR',
        aggregation: 'sum',
        targetValue: 95000,
        unit: '$',
        formulaExpr: '72000 * budget + growth * 950',
      },
      dirty: false,
      updatedAt: now,
      updatedByDevice: deviceLabel,
    },
  };
}

const DEFAULT_WIDGET_STYLES: Record<string, { accentColor: string; minW: number; minH: number; x: number; y: number }> = {
  w_mrr: { accentColor: '#2563EB', minW: 360, minH: 200, x: 64, y: 40 },
  w_churn: { accentColor: '#10B981', minW: 420, minH: 240, x: 456, y: 40 },
  w_pipeline: { accentColor: '#F97316', minW: 360, minH: 268, x: 64, y: 272 },
  w_regions: { accentColor: '#7C3AED', minW: 420, minH: 228, x: 456, y: 312 },
};

const LEGACY_SEED_COLORS = new Set([
  '#09090b',
  '#27272a',
  '#52525b',
  '#71717a',
  '#a1a1aa',
  '#d4d4d8',
  '#e4e4e7',
  '#ffffff',
  '#6366f1',
  '#f59e0b',
  '#ec4899',
]);

export function upgradeCleanSeedLayout(state: OperationalState): OperationalState {
  let changed = false;
  const nextWidgets: Record<string, DashboardWidget> = { ...state.unsavedWork.widgets };
  for (const [id, spec] of Object.entries(DEFAULT_WIDGET_STYLES)) {
    const w = nextWidgets[id];
    if (!w) continue;
    const isLegacyColor = LEGACY_SEED_COLORS.has(w.accentColor.toLowerCase());
    if (!w.dirty && isLegacyColor) {
      nextWidgets[id] = {
        ...w,
        x: spec.x,
        y: spec.y,
        w: Math.max(w.w, spec.minW),
        h: Math.max(w.h, spec.minH),
        accentColor: spec.accentColor,
      };
      changed = true;
    } else if (w.h < spec.minH && id === 'w_pipeline') {
      nextWidgets[id] = { ...w, h: spec.minH };
      changed = true;
    }
  }
  if (!changed) return state;
  return {
    ...state,
    unsavedWork: {
      ...state.unsavedWork,
      widgets: nextWidgets,
    },
  };
}

export function generateHandoffCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function createDefaultOperationalState(
  sessionId: string,
  handoffCode: string,
  deviceId = 'system',
  deviceLabel = 'Origin Workspace'
): OperationalState {
  const now = Date.now();
  return {
    sessionId,
    handoffCode,
    lastUpdatedAt: now,
    lastDeviceId: deviceId,
    lastDeviceLabel: deviceLabel,
    navigation: {
      activeView: 'canvas',
      openTabs: ['canvas', 'calculations', 'permissions'],
      searchQuery: '',
      categoryFilter: 'all',
      leftPanelOpen: true,
      rightPanelOpen: true,
      telemetryOpen: false,
    },
    uiPosition: {
      canvasZoom: 1,
      canvasPan: { x: 0, y: 0 },
      scrollTop: 0,
      scrollLeft: 0,
      activeModal: null,
      focusedField: null,
    },
    workflow: {
      currentStage: 2,
      stages: createInitialStages(),
      lastTransitionAt: now,
    },
    selection: {
      selectedWidgetId: 'w_mrr',
      multiSelectedIds: ['w_mrr'],
      inspectorTab: 'properties',
    },
    unsavedWork: {
      dashboardTitle: 'Q4 Revenue Command Center',
      dashboardTheme: 'midnight',
      dataSource: 'snowflake_prod.revops_mart',
      refreshIntervalSec: 30,
      widgets: createInitialWidgets(deviceLabel),
      dirtyFields: [],
      lastSavedSnapshotAt: now,
    },
    tempCalculations: {
      whatIfGrowthPct: 14,
      whatIfChurnPct: 3.2,
      whatIfBudgetMultiplier: 1.15,
      draftFormulas: {
        f_ltv: {
          id: 'f_ltv',
          name: 'Projected LTV / CAC',
          expression: '(142000 / (churn * 10)) * budget',
          previewResult: 5.1,
          unit: 'x',
          dirty: false,
        },
        f_runway: {
          id: 'f_runway',
          name: 'Net Expansion Delta',
          expression: 'growth * 12400 - churn * 4100',
          previewResult: 160480,
          unit: '$',
          dirty: false,
        },
      },
      scratchpadNotes: 'Check APAC enterprise expansion before Stage 4 sign-off.',
    },
    permissions: {
      shareScope: 'team',
      roles: {
        viewer: {
          canView: true,
          canEditWidgets: false,
          canRunSimulations: false,
          canExportData: false,
          canManageAccess: false,
        },
        analyst: {
          canView: true,
          canEditWidgets: false,
          canRunSimulations: true,
          canExportData: true,
          canManageAccess: false,
        },
        editor: {
          canView: true,
          canEditWidgets: true,
          canRunSimulations: true,
          canExportData: true,
          canManageAccess: false,
        },
        admin: {
          canView: true,
          canEditWidgets: true,
          canRunSimulations: true,
          canExportData: true,
          canManageAccess: true,
        },
      },
      pendingInvites: [
        {
          id: 'inv_1',
          email: 'vp-finance@spectov.io',
          role: 'analyst',
          status: 'draft',
        },
      ],
      draftChangesCount: 0,
    },
    partialActions: {
      widgetWizard: null,
      pendingPublishChecklist: {
        qa_metrics: true,
        verify_permissions: false,
        notify_stakeholders: false,
      },
    },
  };
}

// ---------- Vector Clocks & Hybrid Logical Clocks ----------

export function incrementClock(clock: VectorClock, deviceId: string): VectorClock {
  return {
    ...clock,
    [deviceId]: (clock[deviceId] ?? 0) + 1,
  };
}

export function mergeClocks(a: VectorClock, b: VectorClock): VectorClock {
  const merged: VectorClock = { ...a };
  for (const [k, v] of Object.entries(b)) {
    merged[k] = Math.max(merged[k] ?? 0, v);
  }
  return merged;
}

export type ClockRelation = 'before' | 'after' | 'equal' | 'concurrent';

export function compareClocks(a: VectorClock, b: VectorClock): ClockRelation {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let aLess = false;
  let bLess = false;

  for (const k of keys) {
    const va = a[k] ?? 0;
    const vb = b[k] ?? 0;
    if (va < vb) aLess = true;
    if (vb < va) bLess = true;
  }

  if (!aLess && !bLess) return 'equal';
  if (aLess && !bLess) return 'before';
  if (bLess && !aLess) return 'after';
  return 'concurrent';
}

export function createHlc(prevHlc: string | undefined, deviceId: string, now = Date.now()): string {
  let prevMs = 0;
  let prevCounter = 0;
  if (prevHlc) {
    const parts = prevHlc.split(':');
    prevMs = Number(parts[0]) || 0;
    prevCounter = Number(parts[1]) || 0;
  }
  if (now > prevMs) {
    return `${now}:0:${deviceId}`;
  }
  return `${prevMs}:${prevCounter + 1}:${deviceId}`;
}

export function compareHlc(a: string, b: string): number {
  const [msA, cntA, devA = ''] = a.split(':');
  const [msB, cntB, devB = ''] = b.split(':');
  const nMsA = Number(msA) || 0;
  const nMsB = Number(msB) || 0;
  if (nMsA !== nMsB) return nMsA - nMsB;
  const nCntA = Number(cntA) || 0;
  const nCntB = Number(cntB) || 0;
  if (nCntA !== nCntB) return nCntA - nCntB;
  return devA.localeCompare(devB);
}

// ---------- Path Helpers & State Mutation ----------

export function getByPath(obj: unknown, path: string): unknown {
  if (!path) return obj;
  const parts = path.split('.');
  let curr: unknown = obj;
  for (const part of parts) {
    if (curr === null || typeof curr !== 'object') return undefined;
    curr = (curr as Record<string, unknown>)[part];
  }
  return curr;
}

export function setByPath<T extends object>(obj: T, path: string, value: unknown): T {
  const clone = structuredClone(obj) as Record<string, unknown>;
  const parts = path.split('.');
  let curr: Record<string, unknown> = clone;

  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (curr[key] === null || typeof curr[key] !== 'object') {
      curr[key] = {};
    }
    curr = curr[key] as Record<string, unknown>;
  }

  const lastKey = parts[parts.length - 1];
  if (value === undefined) {
    delete curr[lastKey];
  } else {
    curr[lastKey] = structuredClone(value);
  }
  return clone as T;
}

export function applyOpToState(state: OperationalState, op: StateOp): OperationalState {
  let next = setByPath(state, op.path, op.value);
  next.lastUpdatedAt = Math.max(next.lastUpdatedAt, op.timestamp);
  next.lastDeviceId = op.deviceId;
  next.lastDeviceLabel = op.deviceLabel;

  // Mark unsaved dirty tracking automatically for unsavedWork mutations
  if (op.category === 'unsavedWork' && !op.path.endsWith('.dirtyFields') && !op.path.endsWith('.lastSavedSnapshotAt')) {
    const dirtySet = new Set(next.unsavedWork.dirtyFields);
    dirtySet.add(op.path);
    next.unsavedWork.dirtyFields = Array.from(dirtySet);

    // If mutating a specific widget, mark widget dirty + attribution
    const widgetMatch = op.path.match(/^unsavedWork\.widgets\.([^.]+)/);
    if (widgetMatch) {
      const widgetId = widgetMatch[1];
      if (next.unsavedWork.widgets[widgetId]) {
        next.unsavedWork.widgets[widgetId] = {
          ...next.unsavedWork.widgets[widgetId],
          dirty: true,
          updatedAt: op.timestamp,
          updatedByDevice: op.deviceLabel,
        };
      }
    }
  }

  if (op.category === 'permissions' && op.path !== 'permissions.draftChangesCount') {
    next.permissions = {
      ...next.permissions,
      draftChangesCount: next.permissions.draftChangesCount + 1,
    };
  }

  if (op.category === 'tempCalculations' && op.path.startsWith('tempCalculations.draftFormulas.')) {
    const match = op.path.match(/^tempCalculations\.draftFormulas\.([^.]+)/);
    if (match && next.tempCalculations.draftFormulas[match[1]]) {
      next.tempCalculations.draftFormulas[match[1]] = {
        ...next.tempCalculations.draftFormulas[match[1]],
        dirty: true,
      };
    }
  }

  return next;
}

const CONFLICT_ELIGIBLE_CATEGORIES = new Set<StateCategory>([
  'unsavedWork',
  'tempCalculations',
  'permissions',
  'workflow',
  'partialActions',
]);

export function formatConflictLabel(path: string, op: StateOp): string {
  if (op.description) return op.description;
  return path.replace(/^unsavedWork\.widgets\./, 'Widget ').replace(/\./g, ' › ');
}

export function shouldFlagConflict(localOp: StateOp | undefined, remoteOp: StateOp): boolean {
  if (!localOp) return false;
  if (localOp.deviceId === remoteOp.deviceId) return false;
  if (localOp.path !== remoteOp.path) return false;
  if (!CONFLICT_ELIGIBLE_CATEGORIES.has(remoteOp.category)) return false;
  if (JSON.stringify(localOp.value) === JSON.stringify(remoteOp.value)) return false;

  const rel = compareClocks(localOp.clock, remoteOp.clock);
  return rel === 'concurrent';
}

export function createConflictRecord(localOp: StateOp, remoteOp: StateOp): ConflictRecord {
  return {
    conflictId: `c_${localOp.opId}_${remoteOp.opId}`,
    path: remoteOp.path,
    category: remoteOp.category,
    label: formatConflictLabel(remoteOp.path, remoteOp),
    detectedAt: Date.now(),
    localOp,
    remoteOp,
    status: 'unresolved',
  };
}

// ---------- Safe Formula Evaluator for Temporary Calculations ----------

export function evaluateFormula(
  expression: string,
  state: OperationalState
): { ok: true; value: number } | { ok: false; error: string } {
  const vars: Record<string, number> = {
    growth: state.tempCalculations.whatIfGrowthPct,
    churn: state.tempCalculations.whatIfChurnPct,
    budget: state.tempCalculations.whatIfBudgetMultiplier,
    mrr: 142000,
    arr: 1704000,
    pipeline: 310000,
  };

  const sanitized = expression.trim();
  if (!sanitized) return { ok: false, error: 'Empty formula' };
  if (!/^[0-9a-zA-Z_+\-*/().\s]+$/.test(sanitized)) {
    return { ok: false, error: 'Unsupported characters in formula' };
  }

  let replaced = sanitized;
  for (const [k, v] of Object.entries(vars)) {
    replaced = replaced.replace(new RegExp(`\\b${k}\\b`, 'g'), String(v));
  }

  // After variable substitution, only math tokens may remain
  if (/[a-zA-Z_]/.test(replaced)) {
    return { ok: false, error: 'Unknown variable (use growth, churn, budget, mrr, arr, pipeline)' };
  }

  try {
    const fn = new Function(`"use strict"; return (${replaced});`);
    const result = Number(fn());
    if (!Number.isFinite(result)) {
      return { ok: false, error: 'Result is not finite' };
    }
    return { ok: true, value: Math.round(result * 100) / 100 };
  } catch {
    return { ok: false, error: 'Invalid arithmetic syntax' };
  }
}

// ---------- Contextual Recovery Brief Generator ----------

export function getWorkflowCompletionPct(state: OperationalState): number {
  let completed = 0;
  let total = 0;
  for (const st of state.workflow.stages) {
    completed += st.completedItems.length;
    total += st.totalItems.length;
  }
  return total === 0 ? 0 : Math.round((completed / total) * 100);
}

export function buildRecoveryBrief(
  state: OperationalState,
  fromDeviceLabel?: string,
  fromDeviceType?: DeviceType,
  awaySinceMs?: number
): RecoveryBrief {
  const stageObj =
    state.workflow.stages.find((s) => s.stage === state.workflow.currentStage) ??
    state.workflow.stages[0];

  const completionPct = getWorkflowCompletionPct(state);

  const dirtyWidgetsCount = Object.values(state.unsavedWork.widgets).filter((w) => w.dirty).length;
  const unsavedChangesCount = Math.max(state.unsavedWork.dirtyFields.length, dirtyWidgetsCount);

  const dirtyFormulas = Object.values(state.tempCalculations.draftFormulas).filter((f) => f.dirty).length;
  const tempCalculationsCount =
    dirtyFormulas +
    (state.tempCalculations.whatIfGrowthPct !== 14 ||
    state.tempCalculations.whatIfChurnPct !== 3.2 ||
    state.tempCalculations.whatIfBudgetMultiplier !== 1.15
      ? 1
      : 0);

  const pendingPermissionEdits =
    state.permissions.draftChangesCount +
    state.permissions.pendingInvites.filter((i) => i.status === 'draft').length;

  const wizard = state.partialActions.widgetWizard;
  const hasPartialAction = Boolean(wizard && wizard.active);
  const partialActionSummary =
    wizard && wizard.active
      ? `Half-finished Add Widget Wizard (Step ${wizard.step}/3${wizard.draftTitle ? `: "${wizard.draftTitle}"` : ''})`
      : null;

  const selectedWidget = state.selection.selectedWidgetId
    ? state.unsavedWork.widgets[state.selection.selectedWidgetId]
    : null;

  const uiPositionSummary = `Zoom ${Math.round(state.uiPosition.canvasZoom * 100)}% · Pan (${Math.round(
    state.uiPosition.canvasPan.x
  )}, ${Math.round(state.uiPosition.canvasPan.y)}) · Scroll Y ${Math.round(state.uiPosition.scrollTop)}px`;

  const sourceDevice = fromDeviceLabel || state.lastDeviceLabel || 'previous device';
  const sourceType = fromDeviceType || 'laptop';
  const awayDurationMs = awaySinceMs ? Math.max(0, Date.now() - awaySinceMs) : Math.max(0, Date.now() - state.lastUpdatedAt);

  const details: string[] = [];
  if (unsavedChangesCount > 0) details.push(`${unsavedChangesCount} unsaved change${unsavedChangesCount === 1 ? '' : 's'}`);
  if (tempCalculationsCount > 0)
    details.push(`${tempCalculationsCount} temporary calculation${tempCalculationsCount === 1 ? '' : 's'}`);
  if (pendingPermissionEdits > 0)
    details.push(`${pendingPermissionEdits} pending permission edit${pendingPermissionEdits === 1 ? '' : 's'}`);
  if (hasPartialAction) details.push('1 unfinished widget wizard');
  if (selectedWidget) details.push(`"${selectedWidget.title}" selected`);

  const detailText = details.length > 0 ? details.join(', ') : 'exact UI viewport and selection preserved';

  const summarySentence = `You were editing "${state.unsavedWork.dashboardTitle}" from ${sourceDevice}, at Stage ${stageObj.stage}: ${stageObj.title} (${completionPct}% complete), with ${detailText}.`;

  return {
    sessionId: state.sessionId,
    dashboardTitle: state.unsavedWork.dashboardTitle,
    fromDeviceLabel: sourceDevice,
    fromDeviceType: sourceType,
    awayDurationMs,
    currentStageNumber: stageObj.stage,
    currentStageTitle: stageObj.title,
    workflowCompletionPct: completionPct,
    unsavedChangesCount,
    tempCalculationsCount,
    pendingPermissionEdits,
    hasPartialAction,
    partialActionSummary,
    selectedWidgetTitle: selectedWidget ? selectedWidget.title : null,
    uiPositionSummary,
    summarySentence,
  };
}
