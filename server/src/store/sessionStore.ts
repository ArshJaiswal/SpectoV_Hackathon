import {
  applyOpToState,
  createConflictRecord,
  createDefaultOperationalState,
  generateHandoffCode,
  mergeClocks,
  shouldFlagConflict,
  upgradeCleanSeedLayout,
} from '../../../shared/stateEngine';
import {
  ConflictRecord,
  DevicePresence,
  OperationalState,
  SessionSnapshot,
  StateOp,
  VectorClock,
} from '../../../shared/types';
import {
  ConflictModel,
  isMongoConnected,
  SessionModel,
  StateOpModel,
} from '../db/mongo';

export interface ActiveSession {
  sessionId: string;
  handoffCode: string;
  state: OperationalState;
  vectorClock: VectorClock;
  serverSeq: number;
  ops: StateOp[];
  seenOpIds: Set<string>;
  lastOpByPath: Map<string, StateOp>;
  conflicts: ConflictRecord[];
  devices: Map<string, DevicePresence>;
}

class SessionStore {
  private sessions = new Map<string, ActiveSession>();

  async getOrCreateSession(sessionId: string): Promise<ActiveSession> {
    const existing = this.sessions.get(sessionId);
    if (existing) return existing;

    if (isMongoConnected()) {
      const doc = await SessionModel.findOne({ sessionId }).lean();
      if (doc) {
        const opsDocs = await StateOpModel.find({ sessionId })
          .sort({ serverSeq: 1 })
          .limit(300)
          .lean();
        const conflictDocs = await ConflictModel.find({ sessionId }).lean();

        const ops: StateOp[] = opsDocs.map((o) => ({
          opId: o.opId,
          sessionId: o.sessionId,
          serverSeq: o.serverSeq,
          deviceId: o.deviceId,
          deviceLabel: o.deviceLabel,
          deviceType: o.deviceType,
          timestamp: o.timestamp,
          hlc: o.hlc,
          clock: (o.clock as VectorClock) || {},
          category: o.category,
          path: o.path,
          value: o.value,
          prevValue: o.prevValue,
          description: o.description,
        }));

        const lastOpByPath = new Map<string, StateOp>();
        const seenOpIds = new Set<string>();
        for (const op of ops) {
          seenOpIds.add(op.opId);
          lastOpByPath.set(op.path, op);
        }

        const devicesMap = new Map<string, DevicePresence>();
        for (const d of (doc.devices as DevicePresence[]) || []) {
          devicesMap.set(d.deviceId, { ...d, online: false });
        }

        const loaded: ActiveSession = {
          sessionId: doc.sessionId,
          handoffCode: doc.handoffCode,
          state: upgradeCleanSeedLayout(doc.state as OperationalState),
          vectorClock: (doc.vectorClock as VectorClock) || {},
          serverSeq: doc.serverSeq || 0,
          ops,
          seenOpIds,
          lastOpByPath,
          conflicts: conflictDocs.map((c) => ({
            conflictId: c.conflictId,
            path: c.path,
            category: c.category,
            label: c.label,
            detectedAt: c.detectedAt,
            localOp: c.localOp,
            remoteOp: c.remoteOp,
            status: c.status,
            resolution: c.resolution,
            resolvedValue: c.resolvedValue,
          })),
          devices: devicesMap,
        };

        this.sessions.set(sessionId, loaded);
        return loaded;
      }
    }

    const handoffCode = generateHandoffCode();
    const state = createDefaultOperationalState(sessionId, handoffCode);
    const created: ActiveSession = {
      sessionId,
      handoffCode,
      state,
      vectorClock: {},
      serverSeq: 0,
      ops: [],
      seenOpIds: new Set(),
      lastOpByPath: new Map(),
      conflicts: [],
      devices: new Map(),
    };

    this.sessions.set(sessionId, created);
    await this.persistSession(created);
    return created;
  }

  async findSessionByHandoffCode(code: string): Promise<ActiveSession | null> {
    const normalized = code.trim().toUpperCase();
    for (const session of this.sessions.values()) {
      if (session.handoffCode.toUpperCase() === normalized) {
        return session;
      }
    }

    if (isMongoConnected()) {
      const doc = await SessionModel.findOne({ handoffCode: normalized }).lean();
      if (doc) {
        return this.getOrCreateSession(doc.sessionId);
      }
    }
    return null;
  }

  async listSessions(): Promise<
    Array<{
      sessionId: string;
      handoffCode: string;
      dashboardTitle: string;
      currentStage: number;
      lastUpdatedAt: number;
      lastDeviceLabel: string;
      onlineDevices: number;
      opCount: number;
    }>
  > {
    if (isMongoConnected()) {
      const docs = await SessionModel.find({})
        .sort({ updatedAt: -1 })
        .limit(20)
        .lean();
      for (const d of docs) {
        if (!this.sessions.has(d.sessionId)) {
          await this.getOrCreateSession(d.sessionId);
        }
      }
    }

    return Array.from(this.sessions.values())
      .map((s) => ({
        sessionId: s.sessionId,
        handoffCode: s.handoffCode,
        dashboardTitle: s.state.unsavedWork.dashboardTitle,
        currentStage: s.state.workflow.currentStage,
        lastUpdatedAt: s.state.lastUpdatedAt,
        lastDeviceLabel: s.state.lastDeviceLabel,
        onlineDevices: Array.from(s.devices.values()).filter((d) => d.online).length,
        opCount: s.ops.length,
      }))
      .sort((a, b) => b.lastUpdatedAt - a.lastUpdatedAt);
  }

  toSnapshot(session: ActiveSession): SessionSnapshot {
    return {
      sessionId: session.sessionId,
      handoffCode: session.handoffCode,
      state: session.state,
      vectorClock: session.vectorClock,
      serverSeq: session.serverSeq,
      opCount: session.ops.length,
      devices: Array.from(session.devices.values()),
    };
  }

  async updateDevicePresence(sessionId: string, device: DevicePresence): Promise<DevicePresence[]> {
    const session = await this.getOrCreateSession(sessionId);
    session.devices.set(device.deviceId, {
      ...device,
      online: true,
      lastSeenAt: Date.now(),
    });
    await this.persistSession(session);
    return Array.from(session.devices.values());
  }

  async markDeviceOffline(sessionId: string, deviceId: string): Promise<DevicePresence[]> {
    const session = this.sessions.get(sessionId);
    if (!session) return [];
    const existing = session.devices.get(deviceId);
    if (existing) {
      session.devices.set(deviceId, {
        ...existing,
        online: false,
        lastSeenAt: Date.now(),
      });
      await this.persistSession(session);
    }
    return Array.from(session.devices.values());
  }

  async applyIncomingOps(
    sessionId: string,
    ops: StateOp[]
  ): Promise<{
    acceptedOps: StateOp[];
    ackedOpIds: string[];
    conflicts: ConflictRecord[];
    serverSeq: number;
    vectorClock: VectorClock;
  }> {
    const session = await this.getOrCreateSession(sessionId);
    const acceptedOps: StateOp[] = [];
    const ackedOpIds: string[] = [];
    const detectedConflicts: ConflictRecord[] = [];

    for (const op of ops) {
      if (session.seenOpIds.has(op.opId)) {
        ackedOpIds.push(op.opId);
        continue;
      }

      const prevPathOp = session.lastOpByPath.get(op.path);
      if (shouldFlagConflict(prevPathOp, op)) {
        const conflict = createConflictRecord(prevPathOp!, op);
        session.conflicts.push(conflict);
        detectedConflicts.push(conflict);
        ackedOpIds.push(op.opId);
        session.seenOpIds.add(op.opId);
        await this.persistConflict(sessionId, conflict);
        continue;
      }

      session.serverSeq += 1;
      const stampedOp: StateOp = {
        ...op,
        serverSeq: session.serverSeq,
      };

      session.seenOpIds.add(stampedOp.opId);
      session.ops.push(stampedOp);
      if (session.ops.length > 500) {
        session.ops = session.ops.slice(-500);
      }
      session.lastOpByPath.set(stampedOp.path, stampedOp);
      session.state = applyOpToState(session.state, stampedOp);
      session.vectorClock = mergeClocks(session.vectorClock, stampedOp.clock);

      acceptedOps.push(stampedOp);
      ackedOpIds.push(stampedOp.opId);
      await this.persistOp(stampedOp);
    }

    if (acceptedOps.length > 0 || detectedConflicts.length > 0) {
      await this.persistSession(session);
    }

    return {
      acceptedOps,
      ackedOpIds,
      conflicts: detectedConflicts,
      serverSeq: session.serverSeq,
      vectorClock: session.vectorClock,
    };
  }

  async commitCheckpoint(sessionId: string, timestamp: number): Promise<void> {
    const session = await this.getOrCreateSession(sessionId);
    session.state = {
      ...session.state,
      unsavedWork: {
        ...session.state.unsavedWork,
        dirtyFields: [],
        lastSavedSnapshotAt: timestamp,
        widgets: Object.fromEntries(
          Object.entries(session.state.unsavedWork.widgets).map(([id, w]) => [
            id,
            { ...w, dirty: false },
          ])
        ),
      },
      permissions: {
        ...session.state.permissions,
        draftChangesCount: 0,
      },
    };
    await this.persistSession(session);
  }

  async resetSession(sessionId: string, deviceId: string): Promise<ActiveSession> {
    const existing = await this.getOrCreateSession(sessionId);
    const deviceLabel = existing.devices.get(deviceId)?.deviceLabel || 'Workspace';
    existing.state = createDefaultOperationalState(
      sessionId,
      existing.handoffCode,
      deviceId,
      deviceLabel
    );
    existing.vectorClock = {};
    existing.serverSeq = 0;
    existing.ops = [];
    existing.seenOpIds.clear();
    existing.lastOpByPath.clear();
    existing.conflicts = [];

    if (isMongoConnected()) {
      await Promise.all([
        StateOpModel.deleteMany({ sessionId }),
        ConflictModel.deleteMany({ sessionId }),
      ]);
    }
    await this.persistSession(existing);
    return existing;
  }

  private async persistSession(session: ActiveSession): Promise<void> {
    if (!isMongoConnected()) return;
    try {
      await SessionModel.findOneAndUpdate(
        { sessionId: session.sessionId },
        {
          sessionId: session.sessionId,
          handoffCode: session.handoffCode,
          state: session.state,
          vectorClock: session.vectorClock,
          serverSeq: session.serverSeq,
          opCount: session.ops.length,
          devices: Array.from(session.devices.values()),
        },
        { upsert: true, returnDocument: 'after' }
      );
    } catch (err) {
      console.error('[MongoDB] Failed to persist session:', (err as Error).message);
    }
  }

  private async persistOp(op: StateOp): Promise<void> {
    if (!isMongoConnected()) return;
    try {
      await StateOpModel.updateOne(
        { opId: op.opId },
        { $setOnInsert: op },
        { upsert: true }
      );
    } catch (err) {
      console.error('[MongoDB] Failed to persist op:', (err as Error).message);
    }
  }

  private async persistConflict(sessionId: string, conflict: ConflictRecord): Promise<void> {
    if (!isMongoConnected()) return;
    try {
      await ConflictModel.updateOne(
        { conflictId: conflict.conflictId },
        { $set: { ...conflict, sessionId } },
        { upsert: true }
      );
    } catch (err) {
      console.error('[MongoDB] Failed to persist conflict:', (err as Error).message);
    }
  }
}

export const sessionStore = new SessionStore();
