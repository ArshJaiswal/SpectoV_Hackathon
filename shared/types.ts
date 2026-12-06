export type DeviceType = 'laptop' | 'tablet' | 'mobile' | 'desktop';

export type StateCategory =
  | 'navigation'
  | 'uiPosition'
  | 'workflow'
  | 'selection'
  | 'unsavedWork'
  | 'tempCalculations'
  | 'permissions'
  | 'partialActions';

export type VectorClock = Record<string, number>;

export interface WidgetMetricConfig {
  metric: string;
  aggregation: 'sum' | 'avg' | 'count' | 'p95' | 'growth';
  targetValue: number;
  unit: string;
  formulaExpr: string;
}

export interface DashboardWidget {
  id: string;
  title: string;
  type: 'kpi' | 'line_chart' | 'bar_chart' | 'funnel' | 'table';
  x: number;
  y: number;
  w: number;
  h: number;
  accentColor: string;
  config: WidgetMetricConfig;
  dirty: boolean;
  updatedAt: number;
  updatedByDevice: string;
}

export interface WorkflowStage {
  stage: 1 | 2 | 3 | 4 | 5;
  key: 'source' | 'layout' | 'metrics' | 'permissions' | 'publish';
  title: string;
  subtitle: string;
  completedItems: string[];
  totalItems: string[];
}

export interface DraftFormula {
  id: string;
  name: string;
  expression: string;
  previewResult: number;
  unit: string;
  dirty: boolean;
}

export type RoleKey = 'viewer' | 'analyst' | 'editor' | 'admin';

export interface PermissionFlags {
  canView: boolean;
  canEditWidgets: boolean;
  canRunSimulations: boolean;
  canExportData: boolean;
  canManageAccess: boolean;
}

export interface PendingInvite {
  id: string;
  email: string;
  role: RoleKey;
  status: 'draft' | 'queued';
}

export interface WidgetWizardDraft {
  active: boolean;
  step: 1 | 2 | 3;
  draftTitle: string;
  draftType: DashboardWidget['type'];
  draftMetric: string;
  draftAggregation: WidgetMetricConfig['aggregation'];
  draftTarget: string;
  draftFormula: string;
}

export interface OperationalState {
  sessionId: string;
  handoffCode: string;
  lastUpdatedAt: number;
  lastDeviceId: string;
  lastDeviceLabel: string;

  navigation: {
    activeView: 'canvas' | 'calculations' | 'permissions' | 'review';
    openTabs: string[];
    searchQuery: string;
    categoryFilter: 'all' | DashboardWidget['type'];
    leftPanelOpen: boolean;
    rightPanelOpen: boolean;
    telemetryOpen: boolean;
  };

  uiPosition: {
    canvasZoom: number;
    canvasPan: { x: number; y: number };
    scrollTop: number;
    scrollLeft: number;
    activeModal: string | null;
    focusedField: string | null;
  };

  workflow: {
    currentStage: 1 | 2 | 3 | 4 | 5;
    stages: WorkflowStage[];
    lastTransitionAt: number;
  };

  selection: {
    selectedWidgetId: string | null;
    multiSelectedIds: string[];
    inspectorTab: 'properties' | 'data' | 'style';
  };

  unsavedWork: {
    dashboardTitle: string;
    dashboardTheme: 'midnight' | 'emerald' | 'amber';
    dataSource: string;
    refreshIntervalSec: number;
    widgets: Record<string, DashboardWidget>;
    dirtyFields: string[];
    lastSavedSnapshotAt: number | null;
  };

  tempCalculations: {
    whatIfGrowthPct: number;
    whatIfChurnPct: number;
    whatIfBudgetMultiplier: number;
    draftFormulas: Record<string, DraftFormula>;
    scratchpadNotes: string;
  };

  permissions: {
    shareScope: 'private' | 'team' | 'organization' | 'public_link';
    roles: Record<RoleKey, PermissionFlags>;
    pendingInvites: PendingInvite[];
    draftChangesCount: number;
  };

  partialActions: {
    widgetWizard: WidgetWizardDraft | null;
    pendingPublishChecklist: Record<string, boolean>;
  };
}

export interface StateOp {
  opId: string;
  sessionId: string;
  deviceId: string;
  deviceLabel: string;
  deviceType: DeviceType;
  timestamp: number;
  hlc: string; // Hybrid Logical Clock "<physicalMs>:<logicalCounter>:<deviceId>"
  clock: VectorClock;
  category: StateCategory;
  path: string; // Dot-separated path inside OperationalState, e.g. "unsavedWork.widgets.w1.title"
  value: unknown;
  prevValue?: unknown;
  description: string;
  serverSeq?: number;
}

export interface ConflictRecord {
  conflictId: string;
  path: string;
  category: StateCategory;
  label: string;
  detectedAt: number;
  localOp: StateOp;
  remoteOp: StateOp;
  status: 'unresolved' | 'resolved';
  resolution?: 'local' | 'remote' | 'merged';
  resolvedValue?: unknown;
}

export interface DevicePresence {
  deviceId: string;
  deviceLabel: string;
  deviceType: DeviceType;
  browser: string;
  online: boolean;
  lastSeenAt: number;
  currentStage: number;
  activeView: string;
}

export interface RecoveryBrief {
  sessionId: string;
  dashboardTitle: string;
  fromDeviceLabel: string;
  fromDeviceType: DeviceType;
  awayDurationMs: number;
  currentStageNumber: number;
  currentStageTitle: string;
  workflowCompletionPct: number;
  unsavedChangesCount: number;
  tempCalculationsCount: number;
  pendingPermissionEdits: number;
  hasPartialAction: boolean;
  partialActionSummary: string | null;
  selectedWidgetTitle: string | null;
  uiPositionSummary: string;
  summarySentence: string;
}

export interface SessionSnapshot {
  sessionId: string;
  handoffCode: string;
  state: OperationalState;
  vectorClock: VectorClock;
  serverSeq: number;
  opCount: number;
  devices: DevicePresence[];
}

export type WsClientMessage =
  | {
      type: 'JOIN_SESSION';
      sessionId: string;
      device: DevicePresence;
      lastAckSeq: number;
      clientClock: VectorClock;
      pendingOps: StateOp[];
    }
  | {
      type: 'PUSH_OPS';
      sessionId: string;
      deviceId: string;
      ops: StateOp[];
    }
  | {
      type: 'HEARTBEAT';
      sessionId: string;
      device: DevicePresence;
    }
  | {
      type: 'SAVE_COMMIT';
      sessionId: string;
      deviceId: string;
      timestamp: number;
    }
  | {
      type: 'RESET_SESSION';
      sessionId: string;
      deviceId: string;
    };

export type WsServerMessage =
  | {
      type: 'SESSION_SYNC';
      snapshot: SessionSnapshot;
      missedOps: StateOp[];
      conflicts: ConflictRecord[];
      ackedOpIds: string[];
    }
  | {
      type: 'OPS_BROADCAST';
      ops: StateOp[];
      serverSeq: number;
      senderDeviceId: string;
      vectorClock: VectorClock;
    }
  | {
      type: 'OPS_ACK';
      ackedOpIds: string[];
      serverSeq: number;
      conflicts: ConflictRecord[];
    }
  | {
      type: 'PRESENCE_UPDATE';
      devices: DevicePresence[];
    }
  | {
      type: 'SESSION_COMMITTED';
      timestamp: number;
      byDeviceId: string;
    }
  | {
      type: 'ERROR';
      message: string;
    };
