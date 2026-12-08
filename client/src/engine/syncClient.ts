import {
  applyOpToState,
  buildRecoveryBrief,
  createConflictRecord,
  createDefaultOperationalState,
  createHlc,
  generateHandoffCode,
  getByPath,
  incrementClock,
  mergeClocks,
  shouldFlagConflict,
  upgradeCleanSeedLayout,
} from '@shared/stateEngine';
import {
  ConflictRecord,
  DevicePresence,
  DeviceType,
  OperationalState,
  RecoveryBrief,
  StateCategory,
  StateOp,
  VectorClock,
  WsClientMessage,
  WsServerMessage,
} from '@shared/types';
import {
  appendLocalOpLog,
  deleteLocalSession,
  enqueueOutboxOp,
  getLocalOpLog,
  getOutboxOps,
  getOrCreateDeviceIdentity,
  loadLocalSession,
  removeOutboxOps,
  saveDeviceIdentity,
  saveLocalSession,
} from './indexedDbStore';

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'reconnecting' | 'conflict';

export interface SyncStoreSnapshot {
  ready: boolean;
  sessionId: string;
  handoffCode: string;
  state: OperationalState;
  vectorClock: VectorClock;
  lastAckSeq: number;
  device: DevicePresence;
  devices: DevicePresence[];
  outboxCount: number;
  outboxOps: StateOp[];
  recentOps: StateOp[];
  conflicts: ConflictRecord[];
  syncStatus: SyncStatus;
  wsConnected: boolean;
  simulatedOffline: boolean;
  recoveryBrief: RecoveryBrief | null;
  showRecoveryBanner: boolean;
  lastSyncMessage: string;
  mongoConnected: boolean;
}

type Listener = (snap: SyncStoreSnapshot) => void;

export class StateSyncClient {
  private sessionId: string;
  private state: OperationalState;
  private vectorClock: VectorClock = {};
  private lastHlc = '';
  private lastAckSeq = 0;
  private device: DevicePresence;
  private devices: DevicePresence[] = [];
  private outboxOps: StateOp[] = [];
  private recentOps: StateOp[] = [];
  private latestLocalOpByPath: Map<string, StateOp> = new Map();
  private conflicts: ConflictRecord[] = [];
  private ws: WebSocket | null = null;
  private wsConnected = false;
  private simulatedOffline = false;
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private bc: BroadcastChannel | null = null;
  private listeners = new Set<Listener>();
  private ready = false;
  private recoveryBrief: RecoveryBrief | null = null;
  private showRecoveryBanner = false;
  private lastSyncMessage = 'Initializing StateSync Engine...';
  private mongoConnected = true;

  constructor(sessionId: string) {
    this.sessionId = sessionId;
    this.device = getOrCreateDeviceIdentity();
    this.state = createDefaultOperationalState(
      sessionId,
      generateHandoffCode(),
      this.device.deviceId,
      this.device.deviceLabel
    );
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private computeSyncStatus(): SyncStatus {
    if (this.conflicts.some((c) => c.status === 'unresolved')) return 'conflict';
    if (this.simulatedOffline || !navigator.onLine) return 'offline';
    if (!this.wsConnected) return 'reconnecting';
    if (this.outboxOps.length > 0) return 'syncing';
    return 'synced';
  }

  getSnapshot(): SyncStoreSnapshot {
    return {
      ready: this.ready,
      sessionId: this.sessionId,
      handoffCode: this.state.handoffCode,
      state: this.state,
      vectorClock: this.vectorClock,
      lastAckSeq: this.lastAckSeq,
      device: this.device,
      devices: this.devices,
      outboxCount: this.outboxOps.length,
      outboxOps: this.outboxOps,
      recentOps: this.recentOps,
      conflicts: this.conflicts,
      syncStatus: this.computeSyncStatus(),
      wsConnected: this.wsConnected,
      simulatedOffline: this.simulatedOffline,
      recoveryBrief: this.recoveryBrief,
      showRecoveryBanner: this.showRecoveryBanner,
      lastSyncMessage: this.lastSyncMessage,
      mongoConnected: this.mongoConnected,
    };
  }

  async init(): Promise<void> {
    // 1. Load IndexedDB local state & pending offline outbox (survives crashes/closes)
    const [localRecord, outbox, opLog] = await Promise.all([
      loadLocalSession(this.sessionId),
      getOutboxOps(this.sessionId),
      getLocalOpLog(this.sessionId, 60),
    ]);

    this.outboxOps = outbox;
    this.recentOps = opLog;

    for (const op of outbox) {
      this.latestLocalOpByPath.set(op.path, op);
    }

    if (localRecord) {
      this.state = upgradeCleanSeedLayout(localRecord.state);
      this.vectorClock = localRecord.vectorClock;
      this.lastAckSeq = localRecord.lastAckSeq;

      // Re-apply any unacked outbox ops idempotently in case crash happened mid-flush
      for (const op of outbox) {
        this.state = applyOpToState(this.state, op);
        this.vectorClock = mergeClocks(this.vectorClock, op.clock);
      }

      const wasFromOtherDevice =
        localRecord.state.lastDeviceId && localRecord.state.lastDeviceId !== this.device.deviceId;
      const hasPendingWork =
        outbox.length > 0 ||
        localRecord.state.unsavedWork.dirtyFields.length > 0 ||
        Boolean(localRecord.state.partialActions.widgetWizard?.active) ||
        localRecord.state.permissions.draftChangesCount > 0;

      if (wasFromOtherDevice || hasPendingWork || Date.now() - localRecord.savedAt > 1500) {
        this.recoveryBrief = buildRecoveryBrief(
          this.state,
          localRecord.lastRemoteDeviceLabel || localRecord.state.lastDeviceLabel,
          localRecord.lastRemoteDeviceType || 'laptop',
          localRecord.savedAt
        );
        this.showRecoveryBanner = true;
      }

      this.lastSyncMessage = `Restored local IndexedDB snapshot (${outbox.length} queued offline ops)`;
    } else {
      // Check if server has a session snapshot via REST before opening WS
      try {
        const res = await fetch(`/api/sessions/${encodeURIComponent(this.sessionId)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.snapshot) {
            this.state = upgradeCleanSeedLayout(data.snapshot.state);
            this.vectorClock = data.snapshot.vectorClock || {};
            this.lastAckSeq = data.snapshot.serverSeq || 0;
            this.mongoConnected = data.mongoConnected ?? true;

            this.recoveryBrief = buildRecoveryBrief(
              this.state,
              this.state.lastDeviceLabel,
              'laptop',
              this.state.lastUpdatedAt
            );
            this.showRecoveryBanner = true;
            await this.persistLocalSnapshot();
            this.lastSyncMessage = `Recovered session from server (${this.state.lastDeviceLabel})`;
          }
        }
      } catch {
        this.lastSyncMessage = 'Working offline with fresh local workspace';
      }
    }

    // 2. Setup BroadcastChannel for instant multi-tab local sync
    if (typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel(`statesync_${this.sessionId}`);
      this.bc.onmessage = (event) => {
        const payload = event.data as { senderDeviceId: string; ops: StateOp[] };
        if (!payload || payload.senderDeviceId === this.device.deviceId) return;
        this.handleIncomingRemoteOps(payload.ops, payload.senderDeviceId);
      };
    }

    // 3. Listen to real browser online/offline events
    window.addEventListener('online', this.handleBrowserOnline);
    window.addEventListener('offline', this.handleBrowserOffline);
    window.addEventListener('beforeunload', this.handleBeforeUnload);

    this.ready = true;
    this.emit();

    // 4. Connect WebSocket
    if (navigator.onLine && !this.simulatedOffline) {
      this.connectWebSocket();
    }
  }

  destroy(): void {
    window.removeEventListener('online', this.handleBrowserOnline);
    window.removeEventListener('offline', this.handleBrowserOffline);
    window.removeEventListener('beforeunload', this.handleBeforeUnload);
    if (this.heartbeatTimer) window.clearInterval(this.heartbeatTimer);
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.bc?.close();
  }

  private handleBrowserOnline = (): void => {
    this.device = { ...this.device, online: !this.simulatedOffline, lastSeenAt: Date.now() };
    if (!this.simulatedOffline) {
      this.lastSyncMessage = 'Network restored — reconnecting & flushing outbox...';
      this.connectWebSocket();
    }
    this.emit();
  };

  private handleBrowserOffline = (): void => {
    this.wsConnected = false;
    this.device = { ...this.device, online: false, lastSeenAt: Date.now() };
    this.lastSyncMessage = 'Browser offline — capturing all edits to IndexedDB outbox';
    this.emit();
  };

  private handleBeforeUnload = (): void => {
    void this.persistLocalSnapshot();
  };

  // ---------- WebSocket Lifecycle ----------

  private connectWebSocket(): void {
    if (this.simulatedOffline || !navigator.onLine) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        this.wsConnected = true;
        this.device = {
          ...this.device,
          online: true,
          lastSeenAt: Date.now(),
          currentStage: this.state.workflow.currentStage,
          activeView: this.state.navigation.activeView,
        };

        const joinMsg: WsClientMessage = {
          type: 'JOIN_SESSION',
          sessionId: this.sessionId,
          device: this.device,
          lastAckSeq: this.lastAckSeq,
          clientClock: this.vectorClock,
          pendingOps: this.outboxOps,
        };
        ws.send(JSON.stringify(joinMsg));
        this.lastSyncMessage = 'Connected to StateSync real-time mesh';

        if (this.heartbeatTimer) window.clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = window.setInterval(() => {
          if (this.ws?.readyState === WebSocket.OPEN && !this.simulatedOffline) {
            const hb: WsClientMessage = {
              type: 'HEARTBEAT',
              sessionId: this.sessionId,
              device: {
                ...this.device,
                lastSeenAt: Date.now(),
                currentStage: this.state.workflow.currentStage,
                activeView: this.state.navigation.activeView,
              },
            };
            this.ws.send(JSON.stringify(hb));
          }
        }, 5000);

        this.emit();
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as WsServerMessage;
          void this.handleServerMessage(msg);
        } catch {
          // ignore malformed packet
        }
      };

      ws.onclose = () => {
        this.wsConnected = false;
        if (this.heartbeatTimer) {
          window.clearInterval(this.heartbeatTimer);
          this.heartbeatTimer = null;
        }
        if (!this.simulatedOffline && navigator.onLine) {
          this.lastSyncMessage = 'Sync link interrupted — retrying in 2s...';
          this.reconnectTimer = window.setTimeout(() => this.connectWebSocket(), 2000);
        }
        this.emit();
      };

      ws.onerror = () => {
        this.wsConnected = false;
        this.emit();
      };
    } catch {
      this.wsConnected = false;
      this.emit();
    }
  }

  private async handleServerMessage(msg: WsServerMessage): Promise<void> {
    if (msg.type === 'SESSION_SYNC') {
      const { snapshot, missedOps, conflicts, ackedOpIds } = msg;

      if (ackedOpIds.length > 0) {
        await removeOutboxOps(ackedOpIds);
        const ackSet = new Set(ackedOpIds);
        this.outboxOps = this.outboxOps.filter((op) => !ackSet.has(op.opId));
      }

      if (snapshot.opCount > 0 && this.lastAckSeq === 0 && this.outboxOps.length === 0) {
        // Fresh device joining an active session: hydrate full remote operational state!
        const prevDevice = snapshot.state.lastDeviceLabel;
        this.state = upgradeCleanSeedLayout(snapshot.state);
        this.vectorClock = mergeClocks(this.vectorClock, snapshot.vectorClock);
        this.lastAckSeq = snapshot.serverSeq;
        this.devices = snapshot.devices;

        if (prevDevice && prevDevice !== this.device.deviceLabel) {
          this.recoveryBrief = buildRecoveryBrief(
            this.state,
            prevDevice,
            'laptop',
            this.state.lastUpdatedAt
          );
          this.showRecoveryBanner = true;
        }
        this.lastSyncMessage = `Synced full context from ${prevDevice || 'cloud session'}`;
      } else {
        // Incremental catch-up from missed ops
        if (missedOps.length > 0) {
          this.handleIncomingRemoteOps(missedOps, 'server');
        }
        this.vectorClock = mergeClocks(this.vectorClock, snapshot.vectorClock);
        this.lastAckSeq = Math.max(this.lastAckSeq, snapshot.serverSeq);
        this.devices = snapshot.devices;
      }

      if (conflicts.length > 0) {
        this.mergeConflictList(conflicts);
      }

      await this.persistLocalSnapshot();
      this.emit();
      return;
    }

    if (msg.type === 'OPS_BROADCAST') {
      if (msg.senderDeviceId !== this.device.deviceId) {
        this.handleIncomingRemoteOps(msg.ops, msg.senderDeviceId);
      }
      this.vectorClock = mergeClocks(this.vectorClock, msg.vectorClock);
      this.lastAckSeq = Math.max(this.lastAckSeq, msg.serverSeq);
      await this.persistLocalSnapshot();
      this.emit();
      return;
    }

    if (msg.type === 'OPS_ACK') {
      await removeOutboxOps(msg.ackedOpIds);
      const ackSet = new Set(msg.ackedOpIds);
      this.outboxOps = this.outboxOps.filter((op) => !ackSet.has(op.opId));
      this.lastAckSeq = Math.max(this.lastAckSeq, msg.serverSeq);
      for (const id of msg.ackedOpIds) {
        for (const [path, op] of this.latestLocalOpByPath.entries()) {
          if (op.opId === id) {
            this.latestLocalOpByPath.delete(path);
          }
        }
      }
      if (msg.conflicts.length > 0) {
        this.mergeConflictList(msg.conflicts);
      }
      this.lastSyncMessage = `Synced ${msg.ackedOpIds.length} operation(s) · seq #${msg.serverSeq}`;
      await this.persistLocalSnapshot();
      this.emit();
      return;
    }

    if (msg.type === 'PRESENCE_UPDATE') {
      this.devices = msg.devices;
      this.emit();
      return;
    }

    if (msg.type === 'SESSION_COMMITTED') {
      this.state = {
        ...this.state,
        unsavedWork: {
          ...this.state.unsavedWork,
          dirtyFields: [],
          lastSavedSnapshotAt: msg.timestamp,
          widgets: Object.fromEntries(
            Object.entries(this.state.unsavedWork.widgets).map(([id, w]) => [
              id,
              { ...w, dirty: false },
            ])
          ),
        },
        permissions: {
          ...this.state.permissions,
          draftChangesCount: 0,
        },
      };
      this.lastSyncMessage = `Checkpoint saved by ${msg.byDeviceId === this.device.deviceId ? 'this device' : 'peer device'}`;
      await this.persistLocalSnapshot();
      this.emit();
    }
  }

  private handleIncomingRemoteOps(ops: StateOp[], _senderId: string): void {
    for (const remoteOp of ops) {
      if (remoteOp.deviceId === this.device.deviceId) continue;

      const localOp = this.latestLocalOpByPath.get(remoteOp.path);
      if (shouldFlagConflict(localOp, remoteOp)) {
        const conflict = createConflictRecord(localOp!, remoteOp);
        this.mergeConflictList([conflict]);
        this.lastSyncMessage = `Conflict detected on "${conflict.label}" — review needed`;
      } else {
        this.state = applyOpToState(this.state, remoteOp);
        this.vectorClock = mergeClocks(this.vectorClock, remoteOp.clock);
        this.recentOps = [remoteOp, ...this.recentOps].slice(0, 60);
        void appendLocalOpLog(remoteOp);
        this.lastSyncMessage = `Merged "${remoteOp.description}" from ${remoteOp.deviceLabel}`;
      }
    }
  }

  private mergeConflictList(incoming: ConflictRecord[]): void {
    const existingIds = new Set(this.conflicts.map((c) => c.conflictId));
    for (const c of incoming) {
      if (!existingIds.has(c.conflictId)) {
        this.conflicts = [c, ...this.conflicts];
      }
    }
  }

  // ---------- Public State Capture API ----------

  async mutate(
    category: StateCategory,
    path: string,
    value: unknown,
    description: string
  ): Promise<void> {
    const prevValue = getByPath(this.state, path);
    if (JSON.stringify(prevValue) === JSON.stringify(value)) return;

    this.vectorClock = incrementClock(this.vectorClock, this.device.deviceId);
    this.lastHlc = createHlc(this.lastHlc, this.device.deviceId);

    const op: StateOp = {
      opId: `op_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      sessionId: this.sessionId,
      deviceId: this.device.deviceId,
      deviceLabel: this.device.deviceLabel,
      deviceType: this.device.deviceType,
      timestamp: Date.now(),
      hlc: this.lastHlc,
      clock: { ...this.vectorClock },
      category,
      path,
      value,
      prevValue,
      description,
    };

    this.state = applyOpToState(this.state, op);
    this.recentOps = [op, ...this.recentOps].slice(0, 60);
    this.latestLocalOpByPath.set(path, op);

    // Immediate durability in IndexedDB
    this.outboxOps = [...this.outboxOps, op];
    await Promise.all([
      enqueueOutboxOp(op),
      appendLocalOpLog(op),
      this.persistLocalSnapshot(),
    ]);

    // Broadcast locally across tabs unless offline simulation wants strict isolation
    if (!this.simulatedOffline && this.bc) {
      this.bc.postMessage({ senderDeviceId: this.device.deviceId, ops: [op] });
    }

    // Stream over WebSocket if connected and online
    if (!this.simulatedOffline && this.wsConnected && this.ws?.readyState === WebSocket.OPEN) {
      const msg: WsClientMessage = {
        type: 'PUSH_OPS',
        sessionId: this.sessionId,
        deviceId: this.device.deviceId,
        ops: [op],
      };
      this.ws.send(JSON.stringify(msg));
    } else {
      this.lastSyncMessage = `Captured offline in IndexedDB (${this.outboxOps.length} queued)`;
    }

    this.emit();
  }

  async resolveConflict(
    conflictId: string,
    choice: 'local' | 'remote' | 'merged',
    customMergedValue?: unknown
  ): Promise<void> {
    const target = this.conflicts.find((c) => c.conflictId === conflictId);
    if (!target) return;

    const chosenValue =
      choice === 'local'
        ? target.localOp.value
        : choice === 'remote'
        ? target.remoteOp.value
        : customMergedValue ?? target.remoteOp.value;

    this.conflicts = this.conflicts.map((c) =>
      c.conflictId === conflictId
        ? { ...c, status: 'resolved', resolution: choice, resolvedValue: chosenValue }
        : c
    );

    this.latestLocalOpByPath.delete(target.path);
    await this.mutate(
      target.category,
      target.path,
      chosenValue,
      `Resolved conflict on ${target.label} (${choice})`
    );
    this.emit();
  }

  // ---------- Hackathon Demo & Cross-Device Controls ----------

  setSimulatedOffline(offline: boolean): void {
    this.simulatedOffline = offline;
    if (offline) {
      this.ws?.close();
      this.wsConnected = false;
      this.device = { ...this.device, online: false, lastSeenAt: Date.now() };
      this.lastSyncMessage = 'Offline mode enabled — edits buffered safely in IndexedDB';
      this.emit();
    } else {
      this.device = { ...this.device, online: navigator.onLine, lastSeenAt: Date.now() };
      this.lastSyncMessage = 'Back online — replaying offline queue & checking conflicts...';
      this.emit();
      this.connectWebSocket();
    }
  }

  switchDevicePersona(deviceLabel: string, deviceType: DeviceType): void {
    this.device = {
      ...this.device,
      deviceId: `dev_${deviceType}_${Math.random().toString(36).slice(2, 6)}`,
      deviceLabel,
      deviceType,
      lastSeenAt: Date.now(),
    };
    saveDeviceIdentity(this.device);

    // Reconnect WS with new device persona to demonstrate cross-device presence
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close();
    }
    if (!this.simulatedOffline) {
      this.connectWebSocket();
    }
    this.lastSyncMessage = `Switched active device identity to ${deviceLabel}`;
    this.emit();
  }

  async simulateConcurrentConflict(): Promise<void> {
    // Creates a realistic offline concurrent conflict from a simulated remote Tablet B
    const targetWidget = this.state.unsavedWork.widgets.w_mrr;
    if (!targetWidget) return;

    const localVal = targetWidget.config.targetValue + 25000;
    const remoteVal = targetWidget.config.targetValue + 60000;

    // Step 1: Record a local edit
    await this.mutate(
      'unsavedWork',
      'unsavedWork.widgets.w_mrr.config.targetValue',
      localVal,
      'Updated MRR Target'
    );

    const localOp = this.latestLocalOpByPath.get('unsavedWork.widgets.w_mrr.config.targetValue');
    if (!localOp) return;

    // Step 2: Simulate an offline concurrent op from Tablet B with an incomparable vector clock
    const remoteClock: VectorClock = {
      ...this.vectorClock,
      [this.device.deviceId]: Math.max(0, (this.vectorClock[this.device.deviceId] ?? 1) - 1),
      dev_tablet_sim: 3,
    };

    const simulatedRemoteOp: StateOp = {
      opId: `op_remote_${Date.now()}`,
      sessionId: this.sessionId,
      deviceId: 'dev_tablet_sim',
      deviceLabel: 'Tablet B (Safari · iPadOS)',
      deviceType: 'tablet',
      timestamp: Date.now() + 50,
      hlc: createHlc(this.lastHlc, 'dev_tablet_sim'),
      clock: remoteClock,
      category: 'unsavedWork',
      path: 'unsavedWork.widgets.w_mrr.config.targetValue',
      value: remoteVal,
      prevValue: targetWidget.config.targetValue,
      description: 'Updated MRR Target on Tablet B',
    };

    const conflict = createConflictRecord(localOp, simulatedRemoteOp);
    this.mergeConflictList([conflict]);
    this.lastSyncMessage = 'Simulated concurrent offline conflict between Laptop & Tablet B';
    this.emit();
  }

  async commitCheckpoint(): Promise<void> {
    const now = Date.now();
    this.state = {
      ...this.state,
      unsavedWork: {
        ...this.state.unsavedWork,
        dirtyFields: [],
        lastSavedSnapshotAt: now,
        widgets: Object.fromEntries(
          Object.entries(this.state.unsavedWork.widgets).map(([id, w]) => [
            id,
            { ...w, dirty: false },
          ])
        ),
      },
      permissions: {
        ...this.state.permissions,
        draftChangesCount: 0,
      },
    };
    await this.persistLocalSnapshot();

    if (!this.simulatedOffline && this.ws?.readyState === WebSocket.OPEN) {
      const msg: WsClientMessage = {
        type: 'SAVE_COMMIT',
        sessionId: this.sessionId,
        deviceId: this.device.deviceId,
        timestamp: now,
      };
      this.ws.send(JSON.stringify(msg));
    }
    this.lastSyncMessage = 'Saved clean workspace checkpoint to MongoDB';
    this.emit();
  }

  async resetWorkspace(): Promise<void> {
    await deleteLocalSession(this.sessionId);
    this.state = createDefaultOperationalState(
      this.sessionId,
      this.state.handoffCode,
      this.device.deviceId,
      this.device.deviceLabel
    );
    this.vectorClock = {};
    this.outboxOps = [];
    this.recentOps = [];
    this.conflicts = [];
    this.latestLocalOpByPath.clear();
    this.showRecoveryBanner = false;
    await this.persistLocalSnapshot();

    if (!this.simulatedOffline && this.ws?.readyState === WebSocket.OPEN) {
      const msg: WsClientMessage = {
        type: 'RESET_SESSION',
        sessionId: this.sessionId,
        deviceId: this.device.deviceId,
      };
      this.ws.send(JSON.stringify(msg));
    }
    this.lastSyncMessage = 'Reset workspace to initial baseline';
    this.emit();
  }

  dismissRecoveryBanner(): void {
    this.showRecoveryBanner = false;
    this.emit();
  }

  openRecoveryBrief(): void {
    this.recoveryBrief = buildRecoveryBrief(
      this.state,
      this.state.lastDeviceLabel,
      this.device.deviceType,
      this.state.lastUpdatedAt
    );
    this.showRecoveryBanner = true;
    this.emit();
  }

  async persistLocalSnapshot(): Promise<void> {
    await saveLocalSession({
      sessionId: this.sessionId,
      state: this.state,
      vectorClock: this.vectorClock,
      lastAckSeq: this.lastAckSeq,
      lastRemoteDeviceLabel: this.state.lastDeviceLabel,
      lastRemoteDeviceType: this.device.deviceType,
      savedAt: Date.now(),
    });
  }
}
